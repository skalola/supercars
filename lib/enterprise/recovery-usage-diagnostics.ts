import "server-only";
import { prisma } from "@/lib/prisma";
import { aiDay, recoveryAiLimits } from "@/modules/demand-recovery/domain/recovery-ai-quota";

export async function getRecoveryUsageDiagnostics() {
  const now = new Date();
  const limits = recoveryAiLimits();
  const { start } = aiDay(now);
  const rows = await prisma.enterpriseRecoveryAgentRun.findMany({
    where: { provider: "GROQ", OR: [{ createdAt: { gte: start } }, { status: { in: ["RUNNING", "CANCEL_REQUESTED"] } }] },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, siteAdminRun: true, providerRequests: true, promptTokens: true, completionTokens: true,
      reservedTokens: true, totalTokens: true, durationMs: true, providerRateLimit: true, lastErrorCode: true, retryAt: true, createdAt: true, completedAt: true },
  });
  const sum = (entries: typeof rows) => entries.reduce((total, row) => total + row.reservedTokens, 0);
  const day = rows.filter((row) => row.createdAt >= start || !row.completedAt);
  const minute = rows.filter((row) => !row.completedAt || now.getTime() - row.completedAt.getTime() < 60_000);
  const charged = day.filter((row) => row.providerRequests || row.reservedTokens || !row.completedAt);
  const rates = rows.find((row) => row.providerRateLimit && typeof row.providerRateLimit === "object"
    && Object.keys(row.providerRateLimit).some((key) => key.startsWith("x-ratelimit-")));
  return { now, rows, rates, remaining: {
    runs: Math.max(0, limits.sharedRuns - charged.length), daily: Math.max(0, limits.dailyTokens - sum(day)),
    minute: Math.max(0, limits.minuteTokens - sum(minute)), admin: Math.max(0, limits.adminTokens - sum(day.filter(({ siteAdminRun }) => siteAdminRun))),
  } };
}
