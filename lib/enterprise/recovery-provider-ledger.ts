import "server-only";
import { prisma } from "@/lib/prisma";
import { groqRetryAt, RecoveryAgentProviderError } from "./recovery-agent-provider";
import { aiDay, recoveryAiLimits, rollingTokenRetry } from "@/modules/demand-recovery/domain/recovery-ai-quota";

export async function reserveProviderCall(id: string, planned: number, prior = { calls: 0, consumed: 0 }) {
  const limits = recoveryAiLimits();
  const tokens = prior.consumed + planned;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('recovery-agent-global'))`;
    const now = new Date();
    const { start, reset } = aiDay(now);
    const run = await tx.enterpriseRecoveryAgentRun.findUnique({ where: { id }, select: { status: true, siteAdminRun: true, providerRequests: true, cancelRequestedAt: true } });
    if (run?.status !== "RUNNING" || run.cancelRequestedAt || prior.calls > 1 || run.providerRequests !== prior.calls) throw new RecoveryAgentProviderError("PROVIDER_RESERVATION_UNAVAILABLE");
    if (tokens > limits.minuteTokens || tokens > limits.runTokens) throw new RecoveryAgentProviderError("RUN_TOKEN_LIMIT_EXCEEDED");
    const minuteStart = new Date(now.getTime() - 60_000);
    const rows = await tx.enterpriseRecoveryAgentRun.findMany({
      where: { provider: "GROQ", id: { not: id }, OR: [
        { reservedTokens: { gt: 0 }, OR: [{ createdAt: { gte: start } }, { completedAt: null }, { completedAt: { gt: minuteStart } }] },
        { lastErrorCode: "PROVIDER_RATE_LIMITED", retryAt: { gt: now } },
      ] },
      select: { reservedTokens: true, siteAdminRun: true, createdAt: true, completedAt: true, retryAt: true, lastErrorCode: true, providerRateLimit: true },
    });
    const daily = rows.filter((entry) => entry.createdAt >= start || !entry.completedAt);
    if (daily.reduce((sum, entry) => sum + entry.reservedTokens, tokens) > limits.dailyTokens) {
      throw new RecoveryAgentProviderError("TOKEN_DAILY_LIMIT_REACHED", undefined, reset);
    }
    if (run.siteAdminRun && daily.filter(({ siteAdminRun }) => siteAdminRun).reduce((sum, entry) => sum + entry.reservedTokens, tokens) > limits.adminTokens) {
      throw new RecoveryAgentProviderError("ADMIN_TOKEN_POOL_LIMIT", undefined, reset);
    }
    const rolling = rollingTokenRetry(rows.map((entry) => ({ at: entry.completedAt ?? now, tokens: entry.reservedTokens })), tokens, limits.minuteTokens, now);
    if (rolling) throw new RecoveryAgentProviderError("TOKEN_MINUTE_LIMIT_REACHED", undefined, rolling);
    const latest = rows.filter((entry) => entry.completedAt && entry.providerRateLimit && entry.lastErrorCode !== "TOKEN_MINUTE_LIMIT_REACHED")
      .sort((a, b) => b.completedAt!.getTime() - a.completedAt!.getTime())[0];
    const headers = latest?.providerRateLimit;
    const headerRetry = headers && typeof headers === "object" && !Array.isArray(headers) && latest.completedAt
      ? groqRetryAt(headers, 1, planned, latest.completedAt) : null;
    const retryAt = rows.reduce((max, entry) => entry.lastErrorCode === "PROVIDER_RATE_LIMITED" && entry.retryAt && entry.retryAt > max ? entry.retryAt : max, headerRetry ?? now);
    if (retryAt > now) throw new RecoveryAgentProviderError("PROVIDER_RATE_LIMITED", undefined, retryAt);
    // Write before touching the network. A stopped worker leaves a conservative charge.
    await tx.enterpriseRecoveryAgentRun.update({ where: { id }, data: { reservedTokens: tokens, providerRequests: prior.calls + 1, providerRateLimit: { applicationReservedTokens: tokens } } });
    return tokens;
  });
}
