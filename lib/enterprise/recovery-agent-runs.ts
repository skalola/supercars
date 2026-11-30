import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { persistRecoveryCases } from "@/lib/enterprise/recovery-cases";
import { interpretRecoveryRequest, RecoveryAgentProviderError } from "@/lib/enterprise/recovery-agent-provider";
import { previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";

const DEFAULT_DAILY_RUNS = 10;
const ACTIVE_STATUSES = ["RUNNING", "CANCEL_REQUESTED"];

export class RecoveryAgentRunError extends Error {
  constructor(public readonly code: string, public readonly status: number) { super(code); }
}

export async function runRecoveryAgent(input: { organizationId: string; actorUserId: string; idempotencyKey: string; source: unknown }) {
  const idempotencyKey = input.idempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > 160) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_INVALID", 400);
  const source = asSource(input.source);
  const initialPreview = previewPartnerImport(source);
  if (!initialPreview.valid) throw Object.assign(new RecoveryAgentRunError("IMPORT_VALIDATION_FAILED", 422), { issues: initialPreview.issues });
  const requestRecords = source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "UNRESOLVED_REQUEST");
  if (requestRecords.length !== 1) throw new RecoveryAgentRunError("ONE_UNRESOLVED_REQUEST_REQUIRED", 422);
  const inputHash = fingerprint(source);
  const provider = process.env.RECOVERY_AI_PROVIDER?.trim() || "OPENAI_RESPONSES";
  const model = process.env.RECOVERY_AI_MODEL?.trim() || "UNCONFIGURED";
  const run = await reserveRun({ ...input, idempotencyKey, inputHash, source, provider, model });
  if (run.replayed) return { ...run.value, replayed: true };

  try {
    const request = requestRecords[0];
    const providerResult = await interpretRecoveryRequest(String(request.requestText));
    const enrichedSource = applyInterpretation(source, request, providerResult.interpretation);
    const preview = previewPartnerImport(enrichedSource);
    if (!preview.valid) throw Object.assign(new RecoveryAgentRunError("INTERPRETATION_VALIDATION_FAILED", 422), { issues: preview.issues });
    const cases = planRecoveryCases(enrichedSource);
    const current = await prisma.enterpriseRecoveryAgentRun.findUnique({ where: { id: run.value.id }, select: { cancelRequestedAt: true } });
    if (current?.cancelRequestedAt) return { ...await finishCancelled(run.value.id, providerResult), replayed: false };
    const saved = await persistRecoveryCases({ organizationId: input.organizationId, actorUserId: input.actorUserId, source: enrichedSource, cases });
    const usage = costUsage(providerResult.promptTokens, providerResult.completionTokens);
    const completed = await prisma.enterpriseRecoveryAgentRun.update({
      where: { id: run.value.id },
      data: {
        status: "COMPLETED", interpretation: providerResult.interpretation as unknown as Prisma.InputJsonValue,
        result: { preview, cases: saved, execution: "BLOCKED" } as unknown as Prisma.InputJsonValue,
        recoveryCaseId: saved[0]?.id, promptTokens: providerResult.promptTokens, completionTokens: providerResult.completionTokens,
        toolCalls: providerResult.interpretation.toolPlan.length, estimatedCostMicros: usage, completedAt: new Date(),
      }, select: runSelect,
    });
    return { ...completed, replayed: false };
  } catch (error) {
    const code = error instanceof RecoveryAgentProviderError || error instanceof RecoveryAgentRunError ? error.code : error instanceof Error && "code" in error ? String(error.code) : "AGENT_RUN_FAILED";
    await prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.value.id }, data: { status: "FAILED", lastErrorCode: code, completedAt: new Date() }, select: { id: true } });
    if (error instanceof RecoveryAgentRunError) throw error;
    if (error instanceof RecoveryAgentProviderError) throw new RecoveryAgentRunError(error.code, error.code === "PROVIDER_NOT_CONFIGURED" ? 503 : 502);
    throw error;
  }
}

export async function requestRecoveryAgentCancellation(input: { organizationId: string; runId: string }) {
  const run = await prisma.enterpriseRecoveryAgentRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, select: { id: true, status: true } });
  if (!run) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!ACTIVE_STATUSES.includes(run.status)) return run;
  return prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.id }, data: { status: "CANCEL_REQUESTED", cancelRequestedAt: new Date() }, select: { id: true, status: true } });
}

async function reserveRun(input: { organizationId: string; actorUserId: string; idempotencyKey: string; inputHash: string; source: Source; provider: string; model: string }) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.enterpriseRecoveryAgentRun.findUnique({ where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }, select: runSelect });
    if (existing) {
      if (existing.inputHash !== input.inputHash) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_REUSED", 409);
      return { replayed: true as const, value: existing };
    }
    const start = new Date(); start.setUTCHours(0, 0, 0, 0);
    const [active, daily, dailyCost] = await Promise.all([
      tx.enterpriseRecoveryAgentRun.count({ where: { organizationId: input.organizationId, status: { in: ACTIVE_STATUSES } } }),
      tx.enterpriseRecoveryAgentRun.count({ where: { organizationId: input.organizationId, createdAt: { gte: start } } }),
      tx.enterpriseRecoveryAgentRun.aggregate({ where: { organizationId: input.organizationId, createdAt: { gte: start } }, _sum: { estimatedCostMicros: true } }),
    ]);
    if (active >= boundedNumber(process.env.RECOVERY_AI_MAX_CONCURRENT_RUNS, 1, 1, 5)) throw new RecoveryAgentRunError("CONCURRENCY_LIMIT_REACHED", 429);
    if (daily >= boundedNumber(process.env.RECOVERY_AI_MAX_DAILY_RUNS, DEFAULT_DAILY_RUNS, 1, 100)) throw new RecoveryAgentRunError("DAILY_RUN_LIMIT_REACHED", 429);
    const reservedCost = maximumRunCost();
    const dailySpendLimit = boundedNumber(process.env.RECOVERY_AI_MAX_DAILY_COST_MICROS, 100_000, 1, 10_000_000);
    if (reservedCost !== null && (dailyCost._sum.estimatedCostMicros ?? 0) + reservedCost > dailySpendLimit) throw new RecoveryAgentRunError("DAILY_SPEND_LIMIT_REACHED", 429);
    const value = await tx.enterpriseRecoveryAgentRun.create({ data: { organizationId: input.organizationId, actorUserId: input.actorUserId, idempotencyKey: input.idempotencyKey, inputHash: input.inputHash, provider: input.provider, model: input.model, input: input.source as unknown as Prisma.InputJsonValue, estimatedCostMicros: reservedCost }, select: runSelect });
    return { replayed: false as const, value };
  });
}

async function finishCancelled(id: string, usage: { promptTokens: number | null; completionTokens: number | null }) {
  return prisma.enterpriseRecoveryAgentRun.update({ where: { id }, data: { status: "CANCELLED", promptTokens: usage.promptTokens, completionTokens: usage.completionTokens, estimatedCostMicros: costUsage(usage.promptTokens, usage.completionTokens), completedAt: new Date() }, select: runSelect });
}

type Source = { version: unknown; records: unknown[]; [key: string]: unknown };
function asSource(value: unknown): Source { if (!isRecord(value) || !Array.isArray(value.records)) throw new RecoveryAgentRunError("SOURCE_REQUIRED", 400); return value as Source; }
function applyInterpretation(source: Source, request: Record<string, unknown>, interpretation: { requestedComponent: string | null; quantity: number | null }) {
  const enriched = source.records.map((record) => record === request ? { ...request, requestedComponent: request.requestedComponent || interpretation.requestedComponent || undefined, quantity: request.quantity || interpretation.quantity || undefined } : record);
  return { ...source, records: enriched };
}
function costUsage(inputTokens: number | null, outputTokens: number | null) {
  const inputRate = optionalNonNegative(process.env.RECOVERY_AI_INPUT_COST_MICROS_PER_MILLION_TOKENS);
  const outputRate = optionalNonNegative(process.env.RECOVERY_AI_OUTPUT_COST_MICROS_PER_MILLION_TOKENS);
  if (inputTokens === null || outputTokens === null || inputRate === null || outputRate === null) return null;
  return Math.ceil((inputTokens * inputRate + outputTokens * outputRate) / 1_000_000);
}
function maximumRunCost() {
  const inputRate = optionalNonNegative(process.env.RECOVERY_AI_INPUT_COST_MICROS_PER_MILLION_TOKENS);
  const outputRate = optionalNonNegative(process.env.RECOVERY_AI_OUTPUT_COST_MICROS_PER_MILLION_TOKENS);
  if (inputRate === null || outputRate === null) return null;
  const maxOutput = boundedNumber(process.env.RECOVERY_AI_MAX_OUTPUT_TOKENS, 500, 100, 1_000);
  return Math.ceil((2_000 * inputRate + maxOutput * outputRate) / 1_000_000);
}
function fingerprint(value: unknown) { return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function optionalNonNegative(raw: string | undefined) { const value = Number(raw); return raw && Number.isFinite(value) && value >= 0 ? value : null; }
function boundedNumber(raw: string | undefined, fallback: number, min: number, max: number) { const value = Number(raw); return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback; }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
const runSelect = { id: true, organizationId: true, recoveryCaseId: true, idempotencyKey: true, inputHash: true, status: true, provider: true, model: true, interpretation: true, result: true, promptTokens: true, completionTokens: true, toolCalls: true, estimatedCostMicros: true, cancelRequestedAt: true, completedAt: true, lastErrorCode: true, createdAt: true, updatedAt: true } as const;
