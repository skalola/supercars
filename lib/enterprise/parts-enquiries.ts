import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";
import { PARTS_ENQUIRY_VERSION, partsEnquiryIdempotencyKeySchema, partsEnquirySchema } from "@/modules/demand-recovery/domain/enquiry-contract";
import { canAccessManufacturer, type EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import { reserveEnterpriseUsage } from "@/lib/enterprise/commercial-api-access";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { applyExplicitClarification, inferEnquiryVehicle } from "@/modules/demand-recovery/domain/enquiry-context";
import { followUpFromSnapshot, inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";

type Actor = { organizationId: string; actorUserId: string };
type RunActor = { organizationId: string; actorUserId: string | null; credential?: EnterprisePrincipal };
export const PARTS_ENQUIRY_OPERATION = "parts.enquiry.execute";
const datasetSummary = { id: true, name: true, classification: true, sourceReference: true, checksum: true, recordCount: true, importedAt: true } as const;

export function enquiryPilotSlug(userId: string) {
  return `parts-pilot-${digest(userId).slice(0, 32)}`;
}

export async function startEnquiryPilot(actorUserId: string) {
  const slug = enquiryPilotSlug(actorUserId);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const existing = await tx.enterpriseOrganization.findUnique({ where: { slug }, select: { id: true } });
    if (existing) return existing;
    return tx.enterpriseOrganization.create({
      data: {
        slug, name: "Parts pilot workspace", partnerType: "PARTS_RESELLER",
        memberships: { create: { userId: actorUserId, role: "DEVELOPER" } },
        enquiryDatasetRevisions: { create: sampleDataset() },
      },
      select: { id: true },
    });
  });
}

function sampleDataset() {
  const records = [
    { kind: "APPLICATION", externalId: "sample-application", productReference: "SAMPLE-001", component: "engine air filter", make: "Honda", model: "Civic", yearStart: 2020, yearEnd: 2020, requiredConfiguration: "factory airbox", evidenceReference: "sample-fitment" },
    { kind: "INVENTORY", externalId: "sample-inventory", productReference: "SAMPLE-001", availableQuantity: 4, unitsPerPackage: 1, unitPriceMinor: 2400, currency: "USD", deliveryDays: 2, checkedAt: new Date().toISOString() },
  ];
  return { name: "Sample Civic air filter", classification: "SAMPLE", sourceReference: "SupercarDash synthetic walkthrough", checksum: digest(records), recordCount: records.length, records };
}

export async function ensureEnquirySample(actor: Actor, refresh = false) {
  await authorize(actor);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`parts-sample-${actor.organizationId}`}))`;
    const existing = await tx.enterpriseEnquiryDatasetRevision.findFirst({
      where: { organizationId: actor.organizationId, classification: "SAMPLE" }, orderBy: { importedAt: "desc" }, select: { id: true, importedAt: true },
    });
    if (existing && (!refresh || Date.now() - existing.importedAt.getTime() < 86_400_000)) return { id: existing.id };
    return tx.enterpriseEnquiryDatasetRevision.create({
      data: { organizationId: actor.organizationId, ...sampleDataset() }, select: { id: true },
    });
  });
}

export async function listEnquiryWorkspaces(actorUserId: string) {
  return prisma.enterpriseOrganizationMembership.findMany({
    where: { userId: actorUserId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    take: 10,
    orderBy: { createdAt: "asc" },
    select: { organization: { select: {
      id: true, name: true,
      enquiryDatasetRevisions: { take: 30, orderBy: [{ importedAt: "desc" }, { id: "desc" }], select: { id: true, name: true, classification: true } },
      enquiryConversations: { take: 20, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], select: { id: true, title: true } },
    } } },
  });
}

async function authorize(actor: Actor) {
  if (!await getPartnerImportMembership(actor.actorUserId, actor.organizationId)) throw new RecoveryAgentRunError("ORGANIZATION_ACCESS_DENIED", 403);
}

export async function saveEnquiryDataset(actor: Actor, input: { name: string; sourceReference: string; source: unknown }) {
  await authorize(actor);
  const name = input.name.trim();
  const sourceReference = input.sourceReference.trim();
  if (!name || name.length > 120 || !sourceReference || sourceReference.length > 160) throw new RecoveryAgentRunError("DATASET_METADATA_INVALID", 400);
  const dataset = validateDatasetImport(input.source);
  if (!dataset.valid) throw Object.assign(new RecoveryAgentRunError("IMPORT_VALIDATION_FAILED", 422), { issues: dataset.issues });
  return prisma.enterpriseEnquiryDatasetRevision.create({
    data: { organizationId: actor.organizationId, name, classification: "CUSTOMER", sourceReference, checksum: digest(dataset.source.records), recordCount: dataset.source.records.length, records: dataset.source.records },
    select: datasetSummary,
  });
}

export async function executePartsEnquiry(actor: Actor, rawInput: unknown, rawKey: unknown) {
  await authorize(actor);
  return executeEnquiry(actor, rawInput, rawKey);
}

export async function executeCommercialPartsEnquiry(principal: EnterprisePrincipal, rawInput: unknown, rawKey: unknown) {
  const now = new Date();
  const entitlement = await prisma.enterpriseEntitlement.findUnique({
    where: { organizationId_environment_operation: { organizationId: principal.tenantId, environment: principal.environment, operation: PARTS_ENQUIRY_OPERATION } },
    select: { status: true, startsAt: true, endsAt: true },
  });
  if (entitlement?.status !== "ACTIVE" || entitlement.startsAt > now || (entitlement.endsAt && entitlement.endsAt <= now)) throw new RecoveryAgentRunError("NOT_ENTITLED", 403);
  return executeEnquiry({ organizationId: principal.tenantId, actorUserId: null, credential: principal }, rawInput, rawKey);
}

async function executeEnquiry(actor: RunActor, rawInput: unknown, rawKey: unknown) {
  const parsed = partsEnquirySchema.safeParse(rawInput);
  const key = partsEnquiryIdempotencyKeySchema.safeParse(rawKey);
  if (!parsed.success || !key.success) throw new RecoveryAgentRunError("ENQUIRY_INPUT_INVALID", 400);
  const input = parsed.data;
  if (actor.credential && ("intent" in input || ("datasetRevisionId" in input && (input.task || input.productReference || input.configuration)))) throw new RecoveryAgentRunError("ENQUIRY_INPUT_INVALID", 400);
  const metering: { remaining: number | null; resetsAt: string | null } = { remaining: null, resetsAt: null };
  const reserveExecutionUnit = actor.credential ? async (tx: Prisma.TransactionClient, now: Date) => {
    const result = await reserveEnterpriseUsage(tx, actor.credential!, PARTS_ENQUIRY_OPERATION, now);
    if (!result.allowed) throw new RecoveryAgentRunError(result.code, result.code === "QUOTA_EXCEEDED" ? 429 : result.code === "NOT_ENTITLED" ? 403 : 503);
    metering.remaining = result.remaining;
    metering.resetsAt = result.resetsAt.toISOString();
  } : undefined;
  const runActor = { ...actor, reserveExecutionUnit };
  const { run, datasetRevision } = "conversationId" in input
    ? await replyToEnquiry(runActor, input, key.data)
    : await startEnquiry(runActor, input, key.data);
  return { ...enquiryResult(run), datasetRevision, replayed: run.replayed, metering };
}

type ExecutionActor = RunActor & Pick<Parameters<typeof runRecoveryAgent>[0], "reserveExecutionUnit">;

async function startEnquiry(actor: ExecutionActor, input: Extract<ReturnType<typeof partsEnquirySchema.parse>, { datasetRevisionId: string }>, key: string) {
  const dataset = await prisma.enterpriseEnquiryDatasetRevision.findUnique({
    where: { organizationId_id: { organizationId: actor.organizationId, id: input.datasetRevisionId } }, select: { ...datasetSummary, records: true },
  });
  if (!dataset || !Array.isArray(dataset.records)) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
  restrictDataset(actor.credential, dataset.classification);
  const inspection = input.task === "CHECK_FITMENT" || input.task === "CHECK_STOCK" ? input.task : null;
  if (inspection && !input.productReference) throw new RecoveryAgentRunError("PRODUCT_REFERENCE_REQUIRED", 422);
  const vehicle = input.vehicle ?? (!actor.credential ? inferEnquiryVehicle(input.message, dataset.records) : null);
  if (!vehicle && inspection !== "CHECK_STOCK") throw new RecoveryAgentRunError("VEHICLE_CONTEXT_REQUIRED", 422);
  let context: { vin?: string; make?: string; model?: string; year?: number } = vehicle?.mode === "VIN" ? { vin: vehicle.vin } : { make: vehicle?.make, model: vehicle?.model, year: vehicle?.year };
  if ((actor.credential || inspection === "CHECK_FITMENT") && vehicle?.mode === "VIN") {
    const { resolution } = await resolveVehicle({ request: vehicle, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
    const candidate = resolution.candidate;
    if (!candidate) throw new RecoveryAgentRunError("VEHICLE_NOT_RESOLVED", resolution.status === "PROVIDER_UNAVAILABLE" ? 503 : 422);
    if (actor.credential) requireManufacturer(actor.credential, candidate.makeSlug);
    context = { vin: vehicle.vin, make: candidate.makeName, model: candidate.modelName, year: candidate.year ?? undefined };
  } else if (actor.credential && vehicle?.mode === "MODEL") {
    requireManufacturer(actor.credential, makeSlug(vehicle.make));
  }
  const source = { version: PARTNER_IMPORT_VERSION, ...(inspection ? { task: inspection, productReference: input.productReference } : {}), records: [
    { kind: "UNRESOLVED_REQUEST", externalId: digest([actor.organizationId, key]), requestText: input.message, ...context, ...(inspection === "CHECK_FITMENT" && input.configuration ? { currentConfiguration: input.configuration } : {}) },
    ...dataset.records,
  ] };
  assertSourceSize(source);
  const { id, name, classification, sourceReference, checksum, recordCount, importedAt } = dataset;
  const datasetRevision = { id, name, classification, sourceReference, checksum, recordCount, importedAt };
  const snapshot = inspection && input.productReference ? jsonObject(inspectPartsDataset({
    task: inspection, productReference: input.productReference, records: dataset.records, vehicle: context, configuration: input.configuration,
  })) : undefined;
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, snapshot, turn: { datasetRevisionId: dataset.id, title: input.message.slice(0, 100), message: input.message, vehicle: vehicle ?? { mode: "PRODUCT" } } });
  return { run, datasetRevision };
}

async function replyToEnquiry(actor: ExecutionActor, input: Extract<ReturnType<typeof partsEnquirySchema.parse>, { conversationId: string }>, key: string) {
  const parent = await prisma.enterpriseRecoveryAgentRun.findFirst({
    where: { organizationId: actor.organizationId, conversationId: input.conversationId, id: input.replyToRunId },
    select: { input: true, result: true, interpretation: true, conversation: { select: { vehicle: true, credentialEnvironment: true, datasetRevision: { select: datasetSummary } } } },
  });
  if (!parent?.conversation) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!isObject(parent.input) || !Array.isArray(parent.input.records)) throw new RecoveryAgentRunError("RUN_CONTEXT_INVALID", 409);
  if (input.intent === "FOLLOW_UP") {
    const explanation = isObject(parent.interpretation) ? parent.interpretation.explanation : null;
    const run = await runRecoveryAgent({
      ...actor, idempotencyKey: key, source: { version: PARTNER_IMPORT_VERSION, records: [] }, parentRunId: input.replyToRunId,
      turn: { id: input.conversationId, message: input.message, intent: "FOLLOW_UP" },
      snapshot: jsonObject(followUpFromSnapshot(input.message, parent.result, explanation)),
    });
    return { run, datasetRevision: parent.conversation.datasetRevision };
  }
  if (actor.credential) {
    if (parent.input.task) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
    restrictDataset(actor.credential, parent.conversation.datasetRevision.classification);
    if (parent.conversation.credentialEnvironment && parent.conversation.credentialEnvironment !== actor.credential.environment) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
    const previous = parent.input.records.find((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST");
    if (!isObject(previous) || typeof previous.make !== "string") throw new RecoveryAgentRunError("VEHICLE_NOT_RESOLVED", 422);
    requireManufacturer(actor.credential, makeSlug(previous.make));
  }
  const facts = applyExplicitClarification(input.message, parent.result, parent.input.records);
  const records = parent.input.records.map((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST"
    ? { ...row, ...facts, requestText: `${String(row.requestText)}\nClarification answer: ${input.message}` }
    : row);
  const inspection = parent.input.task === "CHECK_FITMENT" && typeof parent.input.productReference === "string";
  const source = { version: PARTNER_IMPORT_VERSION, records, ...(inspection ? { task: "CHECK_FITMENT", productReference: parent.input.productReference } : {}) };
  assertSourceSize(source);
  const vehicle = facts.year && isObject(parent.conversation.vehicle) && parent.conversation.vehicle.mode === "MODEL"
    ? { ...parent.conversation.vehicle, year: facts.year } as Prisma.InputJsonObject : undefined;
  const request = records.find((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST");
  const snapshot = inspection && !actor.credential && isObject(request) ? jsonObject(inspectPartsDataset({
    task: "CHECK_FITMENT", productReference: String(parent.input.productReference), records,
    vehicle: { make: String(request.make), model: String(request.model), year: typeof request.year === "number" ? request.year : undefined },
    configuration: typeof request.currentConfiguration === "string" ? request.currentConfiguration : undefined,
  })) : undefined;
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, snapshot, parentRunId: input.replyToRunId, turn: { id: input.conversationId, message: input.message, vehicle } });
  return { run, datasetRevision: parent.conversation.datasetRevision };
}

export async function getEnquiryConversation(actor: Actor, conversationId: string) {
  await authorize(actor);
  const conversation = await prisma.enterpriseEnquiryConversation.findUnique({
    where: { organizationId_id: { organizationId: actor.organizationId, id: conversationId } },
    select: { id: true, title: true, vehicle: true, createdAt: true, updatedAt: true, datasetRevision: { select: datasetSummary },
      runs: { take: 30, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { id: true, conversationId: true, conversationMessage: true, status: true, result: true, interpretation: true, totalTokens: true, durationMs: true, lastErrorCode: true, retryAt: true } },
    },
  });
  if (!conversation) throw new RecoveryAgentRunError("CONVERSATION_NOT_FOUND", 404);
  const { runs, ...context } = conversation;
  return { ...context, turns: runs.reverse().map((run) => ({ message: run.conversationMessage, result: enquiryResult(run) })) };
}

function enquiryResult(run: { id: string; conversationId: string | null; status: string; result: Prisma.JsonValue; interpretation: Prisma.JsonValue; totalTokens: number | null; durationMs: number | null; lastErrorCode: string | null; retryAt: Date | null }) {
  const result = isObject(run.result) && Array.isArray(run.result.cases) ? run.result.cases[0] : null;
  const decision = isObject(result) ? result : null;
  const interpretation = isObject(run.interpretation) ? run.interpretation : null;
  return {
    version: PARTS_ENQUIRY_VERSION, runId: run.id, conversationId: run.conversationId, executionState: run.status,
    decisionState: decision?.status ?? null, summary: isObject(run.result) ? run.result.summary ?? interpretation?.explanation ?? null : interpretation?.explanation ?? null,
    task: isObject(run.result) ? run.result.task ?? null : null,
    component: interpretation?.requestedComponent ?? null, caseId: decision?.id ?? null, productReference: decision?.productReference ?? null,
    evidenceReferences: decision?.evidenceReferences ?? [], questions: decision?.questions ?? [], reasons: decision?.reasons ?? [],
    unresolvedConditions: interpretation?.unresolvedConditions ?? [],
    qualification: isObject(run.result) && isObject(run.result.qualification) ? run.result.qualification : null,
    usage: { totalTokens: run.totalTokens, durationMs: run.durationMs }, error: run.lastErrorCode, retryAt: run.retryAt,
  };
}

function assertSourceSize(source: unknown) {
  if (Buffer.byteLength(JSON.stringify(source), "utf8") > PARTNER_IMPORT_MAX_BYTES) throw new RecoveryAgentRunError("IMPORT_TOO_LARGE", 413);
}

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function jsonObject(value: unknown): Prisma.InputJsonObject {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function restrictDataset(principal: EnterprisePrincipal | undefined, classification: string) {
  if (principal && classification !== (principal.environment === "test" ? "SAMPLE" : "CUSTOMER")) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
}

function makeSlug(make: string) {
  return make.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function requireManufacturer(principal: EnterprisePrincipal, slug: string) {
  if (!slug || !canAccessManufacturer(principal, slug)) throw new RecoveryAgentRunError("MANUFACTURER_RESTRICTED", 403);
}
