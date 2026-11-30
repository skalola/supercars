import "server-only";
import crypto from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { persistRecoveryCases } from "@/lib/enterprise/recovery-cases";
import { interpretRecoveryRequest, RecoveryAgentProviderError, type RecoveryToolRequest } from "@/lib/enterprise/recovery-agent-provider";
import { previewPartnerImport } from "@/modules/demand-recovery/domain/partner-import";
import { planRecoveryCases } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";

const ACTIVE_STATUSES = ["RUNNING", "CANCEL_REQUESTED"];

export class RecoveryAgentRunError extends Error {
  constructor(public readonly code: string, public readonly status: number, public readonly retryAt: Date | null = null) { super(code); }
}

type ConversationTurn = { message: string } & (
  { id: string; vehicle?: Prisma.InputJsonValue; intent?: "FOLLOW_UP" } | { datasetRevisionId: string; title: string; vehicle: Prisma.InputJsonValue }
);
type RecoveryRunInput = {
  organizationId: string;
  actorUserId: string | null;
  credential?: { id: string; environment: "test" | "live" };
  idempotencyKey: string;
  source: unknown;
  parentRunId?: string;
  turn?: ConversationTurn;
  reserveExecutionUnit?: (tx: Prisma.TransactionClient, now: Date) => Promise<void>;
  snapshot?: Prisma.InputJsonObject;
};

export async function runRecoveryAgent(input: RecoveryRunInput) {
  const idempotencyKey = input.idempotencyKey.trim();
  if (!idempotencyKey || idempotencyKey.length > 160) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_INVALID", 400);
  const source = asSource(input.source);
  if (input.snapshot) {
    if (!input.turn || !input.actorUserId || input.credential) throw new RecoveryAgentRunError("INSPECTION_NOT_ALLOWED", 403);
    const run = await reserveRun({ ...input, idempotencyKey, inputHash: fingerprint({ source, turn: input.turn, parentRunId: input.parentRunId }), source, provider: "NONE", model: "DETERMINISTIC" });
    return { ...run.value, replayed: run.replayed };
  }
  const initialPreview = previewPartnerImport(source);
  if (!initialPreview.valid) throw Object.assign(new RecoveryAgentRunError("IMPORT_VALIDATION_FAILED", 422), { issues: initialPreview.issues });
  const requestRecords = source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "UNRESOLVED_REQUEST");
  if (requestRecords.length !== 1) throw new RecoveryAgentRunError("ONE_UNRESOLVED_REQUEST_REQUIRED", 422);
  const inputHash = fingerprint(input.turn ? { source, turn: input.turn, parentRunId: input.parentRunId, environment: input.credential?.environment } : source);
  const provider = "GROQ";
  const model = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
  const run = await reserveRun({ ...input, idempotencyKey, inputHash, source, provider, model });
  if (run.replayed) return { ...run.value, replayed: true };

  try {
    const request = requestRecords[0];
    const providerResult = await interpretRecoveryRequest(String(request.requestText), (toolRequest) => retrieveEvidence(source, request, toolRequest, !input.turn));
    const enrichedSource = applyInterpretation(source, request, providerResult.interpretation, providerResult.evidence.resolvedVehicle, providerResult.evidence.records);
    const preview = previewPartnerImport(enrichedSource);
    if (!preview.valid) throw Object.assign(new RecoveryAgentRunError("INTERPRETATION_VALIDATION_FAILED", 422), { issues: preview.issues });
    const cases = planRecoveryCases(enrichedSource);
    const current = await prisma.enterpriseRecoveryAgentRun.findUnique({ where: { id: run.value.id }, select: { cancelRequestedAt: true } });
    if (current?.cancelRequestedAt) return { ...await finishCancelled(run.value.id, providerResult), replayed: false };
    const saved = await persistRecoveryCases({ organizationId: input.organizationId, actorUserId: input.actorUserId, source: enrichedSource, cases });
    const decision = cases[0];
    const sourceRecords = enrichedSource.records.filter(isRecord);
    const qualifiedRequest = sourceRecords.find((record) => record.kind === "UNRESOLVED_REQUEST");
    const applications = sourceRecords.filter((record) => record.kind === "APPLICATION" && qualifiedRequest && sameVehicle(record, qualifiedRequest)
      && normalize(record.component) === normalize(decision.requestedComponent)
      && (!decision.productReference || record.productReference === decision.productReference)
      && decision.evidenceReferences.includes(String(record.evidenceReference)))
      .slice(0, 20).map((record) => pick(record, ["productReference", "component", "make", "model", "yearStart", "yearEnd", "requiredConfiguration", "evidenceReference"]));
    const inventory = decision.productReference ? sourceRecords.find((record) => record.kind === "INVENTORY" && record.productReference === decision.productReference) : undefined;
    const qualification = {
      requestedQuantity: decision.requestedQuantity,
      configuration: typeof qualifiedRequest?.currentConfiguration === "string" ? qualifiedRequest.currentConfiguration : null,
      position: providerResult.interpretation.position,
      stock: inventory ? pick(inventory, ["availableQuantity", "unitsPerPackage", "checkedAt", "deliveryDays", "unitPriceMinor", "currency"]) : null,
      applications,
      proposedAction: decision.proposedAction,
    };
    const usage = costUsage(providerResult.promptTokens, providerResult.completionTokens);
    const completed = await prisma.enterpriseRecoveryAgentRun.update({
      where: { id: run.value.id },
      data: {
        status: "COMPLETED", interpretation: providerResult.interpretation as unknown as Prisma.InputJsonValue,
        result: { preview, cases: saved, qualification, execution: "BLOCKED" } as unknown as Prisma.InputJsonValue,
        recoveryCaseId: saved[0]?.id, promptTokens: providerResult.promptTokens, completionTokens: providerResult.completionTokens, totalTokens: providerResult.totalTokens,
        reservedTokens: providerResult.totalTokens, providerRequests: providerResult.providerRequests, durationMs: providerResult.durationMs, providerRateLimit: providerResult.rateLimit,
        toolCalls: providerResult.interpretation.toolPlan.length, estimatedCostMicros: usage, completedAt: new Date(),
      }, select: runSelect,
    });
    return { ...completed, replayed: false };
  } catch (error) {
    const code = error instanceof RecoveryAgentProviderError || error instanceof RecoveryAgentRunError ? error.code : error instanceof Error && "code" in error ? String(error.code) : "AGENT_RUN_FAILED";
    const retryAt = error instanceof RecoveryAgentProviderError ? error.retryAt : error instanceof RecoveryAgentRunError ? error.retryAt : null;
    await prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.value.id }, data: { status: "FAILED", lastErrorCode: code, retryAt, reservedTokens: code === "PROVIDER_NOT_CONFIGURED" ? 0 : undefined, completedAt: new Date() }, select: { id: true } });
    if (error instanceof RecoveryAgentRunError) throw error;
    if (error instanceof RecoveryAgentProviderError) throw new RecoveryAgentRunError(error.code, error.code === "PROVIDER_NOT_CONFIGURED" ? 503 : error.code === "PROVIDER_RATE_LIMITED" ? 429 : 502, error.retryAt);
    throw error;
  }
}

export async function resumeRecoveryAgent(input: { organizationId: string; actorUserId: string; parentRunId: string; idempotencyKey: string; answer: string }) {
  const answer = input.answer.trim();
  if (!answer || answer.length > 500) throw new RecoveryAgentRunError("CLARIFICATION_ANSWER_INVALID", 400);
  const parent = await prisma.enterpriseRecoveryAgentRun.findFirst({ where: { id: input.parentRunId, organizationId: input.organizationId, conversationId: null }, select: { id: true, input: true, recoveryCase: { select: { status: true } } } });
  if (!parent) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (parent.recoveryCase?.status !== "NEEDS_CLARIFICATION") throw new RecoveryAgentRunError("RUN_NOT_RESUMABLE", 409);
  const source = asSource(parent.input);
  const records = source.records.map((record) => isRecord(record) && record.kind === "UNRESOLVED_REQUEST" ? { ...record, requestText: `${String(record.requestText)}\nClarification answer: ${answer}` } : record);
  return runRecoveryAgent({ organizationId: input.organizationId, actorUserId: input.actorUserId, idempotencyKey: input.idempotencyKey, source: { ...source, records }, parentRunId: parent.id });
}

export async function requestRecoveryAgentCancellation(input: { organizationId: string; runId: string }) {
  const run = await prisma.enterpriseRecoveryAgentRun.findFirst({ where: { id: input.runId, organizationId: input.organizationId }, select: { id: true, status: true } });
  if (!run) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!ACTIVE_STATUSES.includes(run.status)) return run;
  return prisma.enterpriseRecoveryAgentRun.update({ where: { id: run.id }, data: { status: "CANCEL_REQUESTED", cancelRequestedAt: new Date() }, select: { id: true, status: true } });
}

async function reserveRun(input: RecoveryRunInput & { inputHash: string; source: Source; provider: string; model: string }) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('recovery-agent-global'))`;
    const existing = await tx.enterpriseRecoveryAgentRun.findUnique({ where: { organizationId_idempotencyKey: { organizationId: input.organizationId, idempotencyKey: input.idempotencyKey } }, select: runSelect });
    if (existing) {
      if (existing.inputHash !== input.inputHash) throw new RecoveryAgentRunError("IDEMPOTENCY_KEY_REUSED", 409);
      return { replayed: true as const, value: existing };
    }
    const now = new Date();
    let runTokens = 0;
    if (input.snapshot) {
      const since = new Date(now.getTime() - 60 * 60 * 1_000);
      const count = await tx.enterpriseRecoveryAgentRun.count({ where: { actorUserId: input.actorUserId, provider: "NONE", createdAt: { gte: since } } });
      if (count >= 30) throw new RecoveryAgentRunError("ASSISTANT_READ_LIMIT", 429);
    } else {
      const dayStart = new Date(now); dayStart.setUTCHours(0, 0, 0, 0); const minuteStart = new Date(now.getTime() - 60_000);
      const [active, appDaily, organizationDaily, userDaily, minuteTokens, dailyTokens] = await Promise.all([
        tx.enterpriseRecoveryAgentRun.count({ where: { status: { in: ACTIVE_STATUSES } } }),
        tx.enterpriseRecoveryAgentRun.count({ where: { createdAt: { gte: dayStart }, OR: [{ reservedTokens: { gt: 0 } }, { status: { in: ACTIVE_STATUSES } }] } }),
        tx.enterpriseRecoveryAgentRun.count({ where: { organizationId: input.organizationId, createdAt: { gte: dayStart }, OR: [{ reservedTokens: { gt: 0 } }, { status: { in: ACTIVE_STATUSES } }] } }),
        tx.enterpriseRecoveryAgentRun.count({ where: { ...(input.credential ? { actorCredentialId: input.credential.id, organizationId: input.organizationId } : { actorUserId: input.actorUserId }), createdAt: { gte: dayStart }, OR: [{ reservedTokens: { gt: 0 } }, { status: { in: ACTIVE_STATUSES } }] } }),
        tx.enterpriseRecoveryAgentRun.aggregate({ where: { createdAt: { gte: minuteStart } }, _sum: { reservedTokens: true } }),
        tx.enterpriseRecoveryAgentRun.aggregate({ where: { createdAt: { gte: dayStart } }, _sum: { reservedTokens: true } }),
      ]);
      runTokens = boundedNumber(process.env.RECOVERY_AI_MAX_RUN_TOKENS, 6_000, 1_000, 12_000);
      if (active >= boundedNumber(process.env.RECOVERY_AI_MAX_CONCURRENT_RUNS, 1, 1, 5)) throw new RecoveryAgentRunError("CONCURRENCY_LIMIT_REACHED", 429, new Date(now.getTime() + 30_000));
      if (appDaily >= boundedNumber(process.env.RECOVERY_AI_MAX_DAILY_RUNS, 20, 1, 100)) throw new RecoveryAgentRunError("DAILY_RUN_LIMIT_REACHED", 429, nextUtcDay(dayStart));
      if (organizationDaily >= 10 || userDaily >= 5) throw new RecoveryAgentRunError("PROSPECT_DAILY_LIMIT_REACHED", 429, nextUtcDay(dayStart));
      if ((minuteTokens._sum.reservedTokens ?? 0) + runTokens > boundedNumber(process.env.RECOVERY_AI_MAX_TOKENS_PER_MINUTE, 7_000, 1_000, 100_000)) throw new RecoveryAgentRunError("TOKEN_MINUTE_LIMIT_REACHED", 429, new Date(now.getTime() + 60_000));
      if ((dailyTokens._sum.reservedTokens ?? 0) + runTokens > boundedNumber(process.env.RECOVERY_AI_MAX_TOKENS_PER_DAY, 150_000, 10_000, 1_000_000)) throw new RecoveryAgentRunError("TOKEN_DAILY_LIMIT_REACHED", 429, nextUtcDay(dayStart));
      await input.reserveExecutionUnit?.(tx, now);
    }
    let conversationId: string | undefined;
    if (input.turn && "id" in input.turn) {
      conversationId = input.turn.id;
      const latest = await tx.enterpriseRecoveryAgentRun.findFirst({
        where: { organizationId: input.organizationId, conversationId, status: { notIn: ["FAILED", "CANCELLED"] } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, status: true, result: true, recoveryCase: { select: { status: true } } },
      });
      const latestCase = isRecord(latest?.result) && Array.isArray(latest.result.cases) ? latest.result.cases[0] : null;
      const needsClarification = (latest?.recoveryCase?.status ?? (isRecord(latestCase) ? latestCase.status : null)) === "NEEDS_CLARIFICATION";
      if (latest?.id !== input.parentRunId || latest?.status !== "COMPLETED" || (input.turn.intent === "FOLLOW_UP" ? needsClarification : !needsClarification)) throw new RecoveryAgentRunError("RUN_NOT_RESUMABLE", 409);
      const updated = await tx.enterpriseEnquiryConversation.updateMany({
        where: { organizationId: input.organizationId, id: conversationId, deletedAt: null },
        data: { updatedAt: now, vehicle: input.turn.vehicle },
      });
      if (!updated.count) throw new RecoveryAgentRunError("CONVERSATION_NOT_FOUND", 404);
    } else if (input.turn) {
      const { datasetRevisionId, title, vehicle } = input.turn;
      const conversation = await tx.enterpriseEnquiryConversation.create({
        data: { organizationId: input.organizationId, datasetRevisionId, creatorUserId: input.actorUserId, creatorCredentialId: input.credential?.id, credentialEnvironment: input.credential?.environment, title, vehicle }, select: { id: true },
      });
      conversationId = conversation.id;
    }
    const value = await tx.enterpriseRecoveryAgentRun.create({ data: { organizationId: input.organizationId, actorUserId: input.actorUserId, actorCredentialId: input.credential?.id, parentRunId: input.parentRunId, conversationId, conversationMessage: input.turn?.message, idempotencyKey: input.idempotencyKey, inputHash: input.inputHash, provider: input.provider, model: input.model, input: input.source as unknown as Prisma.InputJsonValue, reservedTokens: runTokens, ...(input.snapshot ? { status: "COMPLETED", result: input.snapshot, completedAt: now, totalTokens: 0, durationMs: 0 } : {}), estimatedCostMicros: 0 }, select: runSelect });
    return { replayed: false as const, value };
  });
}

async function finishCancelled(id: string, usage: { promptTokens: number; completionTokens: number; totalTokens: number; providerRequests: number; rateLimit: Record<string, string> }) {
  return prisma.enterpriseRecoveryAgentRun.update({ where: { id }, data: { status: "CANCELLED", promptTokens: usage.promptTokens, completionTokens: usage.completionTokens, totalTokens: usage.totalTokens, reservedTokens: usage.totalTokens, providerRequests: usage.providerRequests, providerRateLimit: usage.rateLimit, estimatedCostMicros: 0, completedAt: new Date() }, select: runSelect });
}

type Source = { version: unknown; records: unknown[]; [key: string]: unknown };
function asSource(value: unknown): Source { if (!isRecord(value) || !Array.isArray(value.records)) throw new RecoveryAgentRunError("SOURCE_REQUIRED", 400); return value as Source; }
function applyInterpretation(source: Source, request: Record<string, unknown>, interpretation: { requestedComponent: string | null; quantity: number | null; currentConfiguration: string | null }, resolvedVehicle?: { make: string; model: string; year: number | null }, evidenceRecords: unknown[] = []) {
  const enriched = source.records.map((record) => record === request ? { ...request, requestedComponent: request.requestedComponent || interpretation.requestedComponent || undefined, quantity: request.quantity || interpretation.quantity || undefined, currentConfiguration: request.currentConfiguration || interpretation.currentConfiguration || undefined, make: request.make || resolvedVehicle?.make, model: request.model || resolvedVehicle?.model, year: request.year || resolvedVehicle?.year || undefined } : record);
  const existingIds = new Set(enriched.filter(isRecord).map((record) => String(record.externalId)));
  return { ...source, records: [...enriched, ...evidenceRecords.filter((record) => isRecord(record) && !existingIds.has(String(record.externalId)))] };
}
function costUsage(inputTokens: number | null, outputTokens: number | null) {
  const inputRate = optionalNonNegative(process.env.RECOVERY_AI_INPUT_COST_MICROS_PER_MILLION_TOKENS);
  const outputRate = optionalNonNegative(process.env.RECOVERY_AI_OUTPUT_COST_MICROS_PER_MILLION_TOKENS);
  if (inputTokens === null || outputTokens === null || inputRate === null || outputRate === null) return null;
  return Math.ceil((inputTokens * inputRate + outputTokens * outputRate) / 1_000_000);
}
async function retrieveEvidence(source: Source, request: Record<string, unknown>, toolRequest: RecoveryToolRequest, allowSharedCatalog: boolean) {
  const resolvedVehicle = await resolveRequestVehicle(request, toolRequest.toolPlan.includes("RESOLVE_VEHICLE"));
  const vehicleRequest = { ...request, make: request.make || resolvedVehicle?.make, model: request.model || resolvedVehicle?.model, year: request.year || resolvedVehicle?.year };
  const requestedComponent = typeof request.requestedComponent === "string" ? request.requestedComponent : toolRequest.requestedComponent;
  const component = normalize(requestedComponent);
  let applications = source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "APPLICATION" && Boolean(component) && normalize(record.component) === component && sameVehicle(record, vehicleRequest));
  if (allowSharedCatalog && !applications.length && requestedComponent && toolRequest.toolPlan.includes("CHECK_APPLICATION") && typeof vehicleRequest.make === "string" && typeof vehicleRequest.model === "string") applications = await loadCatalogApplications(vehicleRequest, requestedComponent);
  const productReferences = new Set(applications.map((record) => String(record.productReference)));
  const inventory = source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "INVENTORY" && productReferences.has(String(record.productReference)));
  const records = [
    ...(toolRequest.toolPlan.includes("RESOLVE_VEHICLE") ? [pick(vehicleRequest, ["externalId", "make", "model", "year"])] : []),
    ...(toolRequest.toolPlan.includes("CHECK_APPLICATION") ? applications.map((record) => pick(record, ["kind", "externalId", "productReference", "component", "make", "model", "yearStart", "yearEnd", "requiredConfiguration", "supersedesProductReference", "evidenceReference"])) : []),
    ...(toolRequest.toolPlan.includes("CHECK_INVENTORY") ? inventory.map((record) => pick(record, ["kind", "externalId", "productReference", "availableQuantity", "unitsPerPackage", "checkedAt", "deliveryDays", "unitPriceMinor", "currency"])) : []),
  ].slice(0, 25);
  const evidenceReferences = records.flatMap((record) => typeof record.evidenceReference === "string" ? [record.evidenceReference] : []);
  return { records, evidenceReferences: [...new Set(evidenceReferences)].slice(0, 20), ...(resolvedVehicle ? { resolvedVehicle } : {}) };
}
async function loadCatalogApplications(request: Record<string, unknown>, component: string) {
  const year = Number.isInteger(request.year) ? Number(request.year) : null;
  const parts = await prisma.performancePart.findMany({
    where: { status: "ACTIVE", catalogPublished: true, OR: [{ componentType: { contains: component, mode: "insensitive" } }, { partType: { contains: component, mode: "insensitive" } }, { name: { contains: component, mode: "insensitive" } }, { canonicalComponent: { is: { name: { contains: component, mode: "insensitive" } } } }], compatibility: { some: { make: { is: { name: { equals: String(request.make), mode: "insensitive" } } }, model: { is: { name: { equals: String(request.model), mode: "insensitive" } } }, ...(year ? { AND: [{ OR: [{ yearStart: null }, { yearStart: { lte: year } }] }, { OR: [{ yearEnd: null }, { yearEnd: { gte: year } }] }] } : {}) } } },
    orderBy: { updatedAt: "desc" }, take: 10,
    select: { id: true, partNumber: true, oemPartNumber: true, componentType: true, partType: true, canonicalComponent: { select: { name: true } }, compatibility: { where: { make: { is: { name: { equals: String(request.make), mode: "insensitive" } } }, model: { is: { name: { equals: String(request.model), mode: "insensitive" } } } }, take: 3, select: { id: true, yearStart: true, yearEnd: true, notes: true, make: { select: { name: true } }, model: { select: { name: true } } } } },
  });
  return parts.flatMap((part) => part.compatibility.map((fitment) => ({ kind: "APPLICATION", externalId: `catalog-application:${fitment.id}`, productReference: part.partNumber || part.oemPartNumber || part.id, component: part.canonicalComponent?.name || part.componentType || part.partType, make: fitment.make?.name, model: fitment.model?.name, yearStart: fitment.yearStart ?? undefined, yearEnd: fitment.yearEnd ?? undefined, requiredConfiguration: fitment.notes ?? undefined, evidenceReference: `catalog-application:${fitment.id}` })));
}
async function resolveRequestVehicle(request: Record<string, unknown>, enabled: boolean) {
  if (!enabled) return null;
  if (typeof request.make === "string" && typeof request.model === "string") return { make: request.make, model: request.model, year: Number.isInteger(request.year) ? Number(request.year) : null };
  if (typeof request.vin !== "string") return null;
  const result = await resolveVehicle({ request: { mode: "VIN", vin: request.vin }, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
  const candidate = result.resolution.candidate;
  return result.resolution.status === "RESOLVED" && candidate ? { make: candidate.makeName, model: candidate.modelName, year: candidate.year } : null;
}
function sameVehicle(application: Record<string, unknown>, request: Record<string, unknown>) { return normalize(application.make) === normalize(request.make) && normalize(application.model) === normalize(request.model); }
function pick(record: Record<string, unknown>, fields: string[]) { return Object.fromEntries(fields.filter((field) => record[field] !== undefined).map((field) => [field, record[field]])); }
function normalize(value: unknown) { return typeof value === "string" ? value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() : ""; }
function nextUtcDay(dayStart: Date) { return new Date(dayStart.getTime() + 24 * 60 * 60 * 1_000); }
function fingerprint(value: unknown) { return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function optionalNonNegative(raw: string | undefined) { const value = Number(raw); return raw && Number.isFinite(value) && value >= 0 ? value : null; }
function boundedNumber(raw: string | undefined, fallback: number, min: number, max: number) { const value = Number(raw); return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback; }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
const runSelect = { id: true, organizationId: true, recoveryCaseId: true, parentRunId: true, conversationId: true, idempotencyKey: true, inputHash: true, status: true, provider: true, model: true, interpretation: true, result: true, promptTokens: true, completionTokens: true, totalTokens: true, reservedTokens: true, providerRequests: true, durationMs: true, providerRateLimit: true, toolCalls: true, estimatedCostMicros: true, retryAt: true, cancelRequestedAt: true, completedAt: true, lastErrorCode: true, createdAt: true, updatedAt: true } as const;
