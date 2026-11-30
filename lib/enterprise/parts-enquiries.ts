import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";
import { PARTS_ENQUIRY_VERSION, partsEnquiryIdempotencyKeySchema, partsEnquirySchema } from "@/modules/demand-recovery/domain/enquiry-contract";

type Actor = { organizationId: string; actorUserId: string };
const datasetSummary = { id: true, name: true, classification: true, sourceReference: true, checksum: true, recordCount: true, importedAt: true } as const;

export async function startEnquiryPilot(actorUserId: string) {
  const slug = `parts-pilot-${digest(actorUserId).slice(0, 32)}`;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${slug}))`;
    const existing = await tx.enterpriseOrganization.findUnique({ where: { slug }, select: { id: true } });
    if (existing) return existing;
    const records = [
      { kind: "APPLICATION", externalId: "sample-application", productReference: "SAMPLE-001", component: "engine air filter", make: "Honda", model: "Civic", yearStart: 2020, yearEnd: 2020, requiredConfiguration: "factory airbox", evidenceReference: "sample-fitment" },
      { kind: "INVENTORY", externalId: "sample-inventory", productReference: "SAMPLE-001", availableQuantity: 4, unitsPerPackage: 1, unitPriceMinor: 2400, currency: "USD", deliveryDays: 2, checkedAt: new Date().toISOString() },
    ];
    return tx.enterpriseOrganization.create({
      data: {
        slug, name: "Parts pilot workspace", partnerType: "PARTS_RESELLER",
        memberships: { create: { userId: actorUserId, role: "DEVELOPER" } },
        enquiryDatasetRevisions: { create: {
          name: "Sample Civic air filter", classification: "SAMPLE", sourceReference: "SupercarDash synthetic walkthrough",
          checksum: digest(records), recordCount: records.length, records,
        } },
      },
      select: { id: true },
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
  const parsed = partsEnquirySchema.safeParse(rawInput);
  const key = partsEnquiryIdempotencyKeySchema.safeParse(rawKey);
  if (!parsed.success || !key.success) throw new RecoveryAgentRunError("ENQUIRY_INPUT_INVALID", 400);
  const input = parsed.data;
  const { run, datasetRevision } = "conversationId" in input
    ? await replyToEnquiry(actor, input, key.data)
    : await startEnquiry(actor, input, key.data);
  return { ...enquiryResult(run), datasetRevision, replayed: run.replayed };
}

async function startEnquiry(actor: Actor, input: Extract<ReturnType<typeof partsEnquirySchema.parse>, { datasetRevisionId: string }>, key: string) {
  const dataset = await prisma.enterpriseEnquiryDatasetRevision.findUnique({
    where: { organizationId_id: { organizationId: actor.organizationId, id: input.datasetRevisionId } }, select: { ...datasetSummary, records: true },
  });
  if (!dataset || !Array.isArray(dataset.records)) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
  const { vehicle } = input;
  const context = vehicle.mode === "VIN" ? { vin: vehicle.vin } : { make: vehicle.make, model: vehicle.model, year: vehicle.year };
  const source = { version: PARTNER_IMPORT_VERSION, records: [
    { kind: "UNRESOLVED_REQUEST", externalId: digest([actor.organizationId, key]), requestText: input.message, ...context },
    ...dataset.records,
  ] };
  assertSourceSize(source);
  const { id, name, classification, sourceReference, checksum, recordCount, importedAt } = dataset;
  const datasetRevision = { id, name, classification, sourceReference, checksum, recordCount, importedAt };
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, turn: { datasetRevisionId: dataset.id, title: input.message.slice(0, 100), message: input.message, vehicle } });
  return { run, datasetRevision };
}

async function replyToEnquiry(actor: Actor, input: Extract<ReturnType<typeof partsEnquirySchema.parse>, { conversationId: string }>, key: string) {
  const parent = await prisma.enterpriseRecoveryAgentRun.findFirst({
    where: { organizationId: actor.organizationId, conversationId: input.conversationId, id: input.replyToRunId },
    select: { input: true, conversation: { select: { datasetRevision: { select: datasetSummary } } } },
  });
  if (!parent?.conversation) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!isObject(parent.input) || !Array.isArray(parent.input.records)) throw new RecoveryAgentRunError("RUN_CONTEXT_INVALID", 409);
  const records = parent.input.records.map((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST"
    ? { ...row, requestText: `${String(row.requestText)}\nClarification answer: ${input.message}` }
    : row);
  const source = { version: PARTNER_IMPORT_VERSION, records };
  assertSourceSize(source);
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, parentRunId: input.replyToRunId, turn: { id: input.conversationId, message: input.message } });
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
    decisionState: decision?.status ?? null, summary: interpretation?.explanation ?? null,
    component: interpretation?.requestedComponent ?? null, caseId: decision?.id ?? null, productReference: decision?.productReference ?? null,
    evidenceReferences: decision?.evidenceReferences ?? [], questions: decision?.questions ?? [], reasons: decision?.reasons ?? [],
    unresolvedConditions: interpretation?.unresolvedConditions ?? [],
    usage: { totalTokens: run.totalTokens, durationMs: run.durationMs }, error: run.lastErrorCode, retryAt: run.retryAt,
  };
}

function assertSourceSize(source: unknown) {
  if (Buffer.byteLength(JSON.stringify(source), "utf8") > PARTNER_IMPORT_MAX_BYTES) throw new RecoveryAgentRunError("IMPORT_TOO_LARGE", 413);
}

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
