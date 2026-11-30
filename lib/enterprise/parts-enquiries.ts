import "server-only";
import { continueEnquirySolution, prepareEnquirySolution, solutionSnapshot, unsupportedMaintenanceSnapshot } from "./enquiry-solutions";
import { AUTOMOTIVE_DEMO_SOURCE, automotiveDemoRecords, isAutomotiveDemoSource } from "@/modules/demand-recovery/domain/automotive-demo";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPartnerImportMembership } from "@/lib/enterprise/partner-import-access";
import { RecoveryAgentRunError, runRecoveryAgent } from "@/lib/enterprise/recovery-agent-runs";
import { validateDatasetImport } from "@/modules/demand-recovery/domain/dataset-import";
import { PARTNER_IMPORT_MAX_BYTES, PARTNER_IMPORT_VERSION } from "@/modules/demand-recovery/domain/partner-import";
import { PARTS_ENQUIRY_VERSION, partsEnquiryIdempotencyKeySchema, partsEnquirySchema, enquiryVehicleSchema } from "@/modules/demand-recovery/domain/enquiry-contract";
import { canAccessManufacturer, type EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import { reserveEnterpriseUsage } from "@/lib/enterprise/commercial-api-access";
import { resolveAssistantVin, vehiclesConflict } from "./enquiry-vehicle";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { applyExplicitClarification, inferEnquiryVehicle } from "@/modules/demand-recovery/domain/enquiry-context";
import { followUpFromSnapshot, inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { explicitProductConfiguration, explicitStockQuantity, routeAdviserEnquiry } from "@/modules/demand-recovery/domain/adviser-intent";

type Actor = { organizationId: string; actorUserId: string };
type RunActor = { organizationId: string; actorUserId: string | null; credential?: EnterprisePrincipal };
export const PARTS_ENQUIRY_OPERATION = "parts.enquiry.execute";
const datasetSummary = { id: true, name: true, classification: true, sourceReference: true, checksum: true, recordCount: true, importedAt: true } as const;
const catalogActivation = "ASSISTANT_COMPANY_CATALOG_ACTIVATED";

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

export async function ensureAutomotiveDemo(actor: Actor) {
  await authorize(actor);
  return prisma.$transaction((tx) => prepareAutomotiveDemoRevision(tx, actor.organizationId));
}

export async function prepareAutomotiveDemoRevision(tx: Prisma.TransactionClient, organizationId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`automotive-demo-${organizationId}`}))`;
  const now = new Date();
  const existing = await tx.enterpriseEnquiryDatasetRevision.findFirst({
    where: { organizationId: organizationId, classification: "SAMPLE", sourceReference: AUTOMOTIVE_DEMO_SOURCE, importedAt: { gte: new Date(now.getTime() - 3_600_000) } },
    select: { id: true },
  });
  if (existing) return existing;
  const records = automotiveDemoRecords(now);
  return tx.enterpriseEnquiryDatasetRevision.create({
    data: { organizationId: organizationId, name: "Ferrari 458 & 488 demo", classification: "SAMPLE", sourceReference: AUTOMOTIVE_DEMO_SOURCE,
      checksum: digest(records), recordCount: records.length, records: jsonObject({ records }).records as Prisma.InputJsonArray },
    select: { id: true },
  });
}

export async function listEnquiryWorkspaces(actorUserId: string) {
  const memberships = await prisma.enterpriseOrganizationMembership.findMany({
    where: { userId: actorUserId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    take: 10,
    orderBy: { createdAt: "asc" },
    select: { role: true, organization: { select: {
      id: true, name: true, slug: true,
      enquiryDatasetRevisions: { take: 30, orderBy: [{ importedAt: "desc" }, { id: "desc" }], select: { id: true, name: true, classification: true, sourceReference: true } },
      auditEvents: { where: { resource: catalogActivation }, orderBy: [{ occurredAt: "desc" }, { id: "desc" }], take: 1, select: { requestId: true } },
      enquiryConversations: {
        where: { deletedAt: null },
        take: 20,
        orderBy: [{ pinnedAt: { sort: "desc", nulls: "last" } }, { updatedAt: "desc" }, { id: "desc" }],
        select: { id: true, title: true, pinnedAt: true, creatorUserId: true },
      },
    } } },
  });
  const missing = memberships.flatMap(({ organization }) => {
    const id = organization.auditEvents[0]?.requestId;
    return id && !organization.enquiryDatasetRevisions.some((revision) => revision.id === id) ? [{ id, organizationId: organization.id }] : [];
  });
  if (missing.length) {
    const revisions = await prisma.enterpriseEnquiryDatasetRevision.findMany({
      where: { classification: "CUSTOMER", OR: missing }, select: { id: true, organizationId: true, name: true, classification: true, sourceReference: true },
    });
    const byOrganization = new Map(revisions.map((revision) => [revision.organizationId, revision]));
    for (const { organization } of memberships) {
      const revision = byOrganization.get(organization.id);
      if (revision) organization.enquiryDatasetRevisions.unshift({ id: revision.id, name: revision.name, classification: revision.classification, sourceReference: revision.sourceReference });
    }
  }
  return memberships.map(({ role, organization }) => ({
    role,
    organization: {
      ...organization,
      enquiryConversations: organization.enquiryConversations.map(({ creatorUserId, pinnedAt, ...conversation }) => ({
        ...conversation, pinned: pinnedAt !== null, canManage: creatorUserId === actorUserId,
      })),
    },
  }));
}

export async function updateEnquiryHistory(actor: Actor, id: string, action: "pin" | "unpin" | "delete") {
  const now = new Date();
  const updated = await prisma.enterpriseEnquiryConversation.updateMany({
    where: {
      id, organizationId: actor.organizationId, creatorUserId: actor.actorUserId, deletedAt: null,
      organization: { status: "ACTIVE", memberships: { some: { userId: actor.actorUserId, status: "ACTIVE" } } },
    },
    data: { pinnedAt: action === "pin" ? now : null, deletedAt: action === "delete" ? now : undefined },
  });
  return updated.count === 1;
}

export async function activateCompanyCatalog(actor: Actor, datasetRevisionId: string) {
  const membership = await getPartnerImportMembership(actor.actorUserId, actor.organizationId);
  if (!membership) throw new RecoveryAgentRunError("ORGANIZATION_ACCESS_DENIED", 403);
  if (!["OWNER", "ADMIN"].includes(membership.role.toUpperCase())) {
    const personal = await prisma.enterpriseOrganization.findFirst({
      where: { id: actor.organizationId, slug: enquiryPilotSlug(actor.actorUserId) }, select: { id: true },
    });
    if (!personal) throw new RecoveryAgentRunError("CATALOG_APPROVAL_REQUIRED", 403);
  }
  const revision = await prisma.enterpriseEnquiryDatasetRevision.findFirst({
    where: { organizationId: actor.organizationId, id: datasetRevisionId, classification: "CUSTOMER" }, select: { id: true },
  });
  if (!revision) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
  await prisma.enterpriseAuditEvent.create({
    data: {
      organizationId: actor.organizationId, actorUserId: actor.actorUserId, requestId: revision.id,
      method: "POST", route: "/developers/data", resource: catalogActivation, requiredScope: "dataset:activate", outcome: "ACTIVATED", status: 200,
    },
    select: { id: true },
  });
  return revision.id;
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
  if (actor.credential && (("intent" in input && !input.solutionVersion) || ("datasetRevisionId" in input && (input.task || input.productReference || input.configuration)))) throw new RecoveryAgentRunError("ENQUIRY_INPUT_INVALID", 400);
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
  return { ...enquiryResult(run), datasetRevision, replayed: run.replayed, metering, allowance: run.allowance };
}

type ExecutionActor = RunActor & Pick<Parameters<typeof runRecoveryAgent>[0], "reserveExecutionUnit">;

async function startEnquiry(actor: ExecutionActor, original: Extract<ReturnType<typeof partsEnquirySchema.parse>, { datasetRevisionId: string }>, key: string) {
  const dataset = await prisma.enterpriseEnquiryDatasetRevision.findUnique({
    where: { organizationId_id: { organizationId: actor.organizationId, id: original.datasetRevisionId } }, select: { ...datasetSummary, records: true },
  });
  if (!dataset || !Array.isArray(dataset.records)) throw new RecoveryAgentRunError("DATASET_NOT_FOUND", 404);
  restrictDataset(actor.credential, dataset.classification);
  const demoDataset = dataset.classification === "SAMPLE" && isAutomotiveDemoSource(dataset.sourceReference);
  if (actor.credential && demoDataset) requireManufacturer(actor.credential, "ferrari");
  const structured = !actor.credential || demoDataset || original.solutionVersion === "1.0";
  const routed = structured && !original.task ? routeAdviserEnquiry(original.message, dataset.records) : null;
  const pendingRoute = routed?.task === "CLARIFY_INTENT" || routed?.task === "CLARIFY_PRODUCT" ? routed : null;
  const input = routed?.task === "CHECK_STOCK" || routed?.task === "CHECK_FITMENT"
    ? { ...original, ...routed, configuration: original.configuration ?? explicitProductConfiguration(original.message, dataset.records, routed.productReference) }
    : original;
  const inspection = input.task === "CHECK_FITMENT" || input.task === "CHECK_STOCK" ? input.task : null;
  if (inspection && !input.productReference) throw new RecoveryAgentRunError("PRODUCT_REFERENCE_REQUIRED", 422);
  const inferred = structured && inspection !== "CHECK_STOCK" ? inferEnquiryVehicle(input.message, dataset.records) : null;
  if (input.vehicle && inferred && await vehiclesConflict(input.vehicle, inferred)) {
    throw new RecoveryAgentRunError("VEHICLE_CONTEXT_CONFLICT", 422);
  }
  let vehicle = input.vehicle ?? inferred;
  if (vehicle?.mode === "MODEL" && !vehicle.year && inferred?.mode === "MODEL" && inferred.year) {
    vehicle = { ...vehicle, year: inferred.year };
  }
  if (!vehicle && !pendingRoute && inspection !== "CHECK_STOCK") throw new RecoveryAgentRunError("VEHICLE_CONTEXT_REQUIRED", 422);
  let context: { vin?: string; make?: string; model?: string; year?: number; vehicleVariant?: string } = vehicle?.mode === "VIN"
    ? { vin: vehicle.vin } : { make: vehicle?.make, model: vehicle?.model, year: vehicle?.year, vehicleVariant: actor.credential ? undefined : vehicle?.variant };
  let savedVehicle: Prisma.InputJsonObject = vehicle ?? { mode: "PRODUCT" };
  if (vehicle?.mode === "VIN" && actor.credential) {
    const { resolution } = await resolveVehicle({ request: vehicle, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
    const candidate = resolution.candidate;
    if (!candidate) throw new RecoveryAgentRunError("VEHICLE_NOT_RESOLVED", resolution.status === "PROVIDER_UNAVAILABLE" ? 503 : 422);
    requireManufacturer(actor.credential, candidate.makeSlug);
    context = { vin: vehicle.vin, make: candidate.makeName, model: candidate.modelName, year: candidate.year ?? undefined };
  } else if (vehicle?.mode === "VIN" && inspection !== "CHECK_STOCK") {
    const { fields, saved, unavailable } = await resolveAssistantVin(vehicle);
    if (fields && saved) {
      context = fields;
      savedVehicle = saved;
    } else if (inspection === "CHECK_FITMENT") {
      throw new RecoveryAgentRunError("VEHICLE_NOT_RESOLVED", unavailable ? 503 : 422);
    }
  } else if (actor.credential && vehicle?.mode === "MODEL") {
    requireManufacturer(actor.credential, makeSlug(vehicle.make));
  }
  if (actor.credential && structured && !demoDataset && inspection === "CHECK_STOCK" && input.productReference) {
    const manufacturers = dataset.records.filter((entry) => isObject(entry) && entry.kind === "APPLICATION" && entry.productReference === input.productReference)
      .flatMap((entry) => isObject(entry) && typeof entry.make === "string" ? [makeSlug(entry.make)] : []);
    if (!manufacturers.length) throw new RecoveryAgentRunError("VEHICLE_CONTEXT_REQUIRED", 422);
    for (const manufacturer of new Set(manufacturers)) requireManufacturer(actor.credential, manufacturer);
  }
  // A scoped credential without resolved vehicle context cannot receive a general list of catalog entries.
  if (actor.credential && !demoDataset && !vehicle && pendingRoute) throw new RecoveryAgentRunError("VEHICLE_CONTEXT_REQUIRED", 422);
  const solutionContext = structured && !inspection && !pendingRoute ? prepareEnquirySolution(input.message, dataset.records, context, dataset.id) : null;
  const source = { version: PARTNER_IMPORT_VERSION, ...(solutionContext ? { solutionContext } : {}), ...(inspection ? { task: inspection, productReference: input.productReference } : {}), ...(pendingRoute ? { pendingRoute } : {}), records: [
    { kind: "UNRESOLVED_REQUEST", externalId: digest([actor.organizationId, key]), requestText: input.message, ...context, ...(inspection === "CHECK_FITMENT" && input.configuration ? { currentConfiguration: input.configuration } : {}) },
    ...dataset.records,
  ] };
  assertSourceSize(source);
  const { id, name, classification, sourceReference, checksum, recordCount, importedAt } = dataset;
  const datasetRevision = { id, name, classification, sourceReference, checksum, recordCount, importedAt };
  const snapshot = inspection && input.productReference ? jsonObject(inspectPartsDataset({
    task: inspection, productReference: input.productReference, records: dataset.records, vehicle: context, configuration: input.configuration,
    requestedQuantity: inspection === "CHECK_STOCK" ? explicitStockQuantity(input.message, input.productReference) : undefined,
  })) : pendingRoute ? routingQuestion(pendingRoute) : solutionContext ? solutionSnapshot(solutionContext, dataset.records, dataset.id) : structured ? unsupportedMaintenanceSnapshot(input.message) : undefined;
  if (!snapshot) requireCompanyProviderApproval(classification, actor.organizationId);
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, snapshot, turn: { datasetRevisionId: dataset.id, title: input.message.slice(0, 100), message: input.message, vehicle: savedVehicle } });
  return { run, datasetRevision };
}

async function replyToEnquiry(actor: ExecutionActor, input: Extract<ReturnType<typeof partsEnquirySchema.parse>, { conversationId: string }>, key: string) {
  const parent = await prisma.enterpriseRecoveryAgentRun.findFirst({
    where: { organizationId: actor.organizationId, conversationId: input.conversationId, id: input.replyToRunId, conversation: { deletedAt: null } },
    select: { input: true, result: true, interpretation: true, conversation: { select: { vehicle: true, credentialEnvironment: true, creatorCredentialId: true, datasetRevision: { select: datasetSummary } } } },
  });
  if (!parent?.conversation) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
  if (!isObject(parent.input) || !Array.isArray(parent.input.records)) throw new RecoveryAgentRunError("RUN_CONTEXT_INVALID", 409);
  const supplied = !actor.credential ? inferEnquiryVehicle(input.message, parent.input.records) : null;
  const stored = !actor.credential ? enquiryVehicleSchema.safeParse(isObject(parent.conversation.vehicle) && parent.conversation.vehicle.mode === "VIN"
    ? { mode: "VIN", vin: parent.conversation.vehicle.vin } : parent.conversation.vehicle) : null;
  if (stored?.success && supplied && await vehiclesConflict(stored.data, supplied)) {
    throw new RecoveryAgentRunError("CONVERSATION_VEHICLE_CONFLICT", 422);
  }
  if (isObject(parent.input.solutionContext)) {
    if (actor.credential) {
      if (input.solutionVersion !== "1.0" || parent.conversation.creatorCredentialId !== actor.credential.id
        || parent.conversation.credentialEnvironment !== actor.credential.environment) throw new RecoveryAgentRunError("RUN_NOT_FOUND", 404);
      restrictDataset(actor.credential, parent.conversation.datasetRevision.classification);
    }
    const run = await continueEnquirySolution({
      actor, key, input, previous: parent.input, result: parent.result, revision: parent.conversation.datasetRevision.id,
      authorizeMake: (make) => { if (actor.credential) requireManufacturer(actor.credential, makeSlug(make)); },
    });
    return { run, datasetRevision: parent.conversation.datasetRevision };
  }
  if (actor.credential && input.intent) throw new RecoveryAgentRunError("ENQUIRY_INPUT_INVALID", 400);
  if (parent.input.pendingRoute) {
    if (actor.credential || input.intent) throw new RecoveryAgentRunError("RUN_NOT_RESUMABLE", 409);
    const pending = parent.input.pendingRoute;
    if (!isObject(pending)) throw new RecoveryAgentRunError("RUN_CONTEXT_INVALID", 409);
    const existingRequest = parent.input.records.find((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST");
    if (!isObject(existingRequest)) throw new RecoveryAgentRunError("RUN_CONTEXT_INVALID", 409);
    const choices = Array.isArray(pending.productReferences) ? pending.productReferences : [];
    const productReference = pending.task === "CLARIFY_INTENT" && typeof pending.productReference === "string"
      ? pending.productReference : choices.includes(input.message.trim()) ? input.message.trim() : null;
    if (!productReference) throw new RecoveryAgentRunError("SELECT_LISTED_PRODUCT", 422);
    const next = routeAdviserEnquiry(`${productReference} ${input.message}`, parent.input.records);
    const route = next.task === "CHECK_STOCK" || next.task === "CHECK_FITMENT" ? next.task : pending.requestedTask === "CHECK_FITMENT" ? "CHECK_FITMENT" : null;
    const vehicle = stored?.success ? stored.data : supplied ?? inferEnquiryVehicle(String(existingRequest.requestText), parent.input.records);
    const previousFields = {
      make: typeof existingRequest.make === "string" ? existingRequest.make : undefined,
      model: typeof existingRequest.model === "string" ? existingRequest.model : undefined,
      year: typeof existingRequest.year === "number" ? existingRequest.year : undefined,
      vehicleVariant: typeof existingRequest.vehicleVariant === "string" ? existingRequest.vehicleVariant : undefined,
    };
    let vehicleFields = previousFields;
    let updatedVehicle: Prisma.InputJsonObject | undefined;
    if (vehicle?.mode === "MODEL") {
      const year = vehicle.year ?? (supplied?.mode === "MODEL" ? supplied.year : undefined) ?? previousFields.year;
      vehicleFields = { make: vehicle.make, model: vehicle.model, year, vehicleVariant: vehicle.variant ?? previousFields.vehicleVariant };
      updatedVehicle = { ...vehicle, year };
    } else if (vehicle?.mode === "VIN" && !previousFields.make && route === "CHECK_FITMENT") {
      const resolved = await resolveAssistantVin(vehicle);
      if (resolved.fields) vehicleFields = { ...previousFields, ...resolved.fields };
      updatedVehicle = resolved.saved;
    }
    const awaiting = !route || (route === "CHECK_FITMENT" && (!vehicleFields.make || !vehicleFields.model));
    const pendingRoute = { task: "CLARIFY_INTENT" as const, productReference, ...(route ? { requestedTask: route } : {}) };
    const configuration = explicitProductConfiguration(input.message, parent.input.records, productReference)
      ?? explicitProductConfiguration(String(existingRequest.requestText), parent.input.records, productReference)
      ?? (typeof existingRequest.currentConfiguration === "string" ? existingRequest.currentConfiguration : undefined);
    const source = { version: PARTNER_IMPORT_VERSION, ...(awaiting ? { pendingRoute } : { task: route, productReference }), records: parent.input.records.map((row) =>
      row === existingRequest ? { ...existingRequest, ...vehicleFields, ...(configuration ? { currentConfiguration: configuration } : {}) } : row),
    };
    const snapshot = awaiting
      ? routingQuestion(pendingRoute, route === "CHECK_FITMENT" ? "What are the vehicle’s year, make, and model?" : undefined)
      : jsonObject(inspectPartsDataset({
        task: route, productReference, records: source.records, vehicle: vehicleFields, configuration,
        requestedQuantity: route === "CHECK_STOCK" ? explicitStockQuantity(String(existingRequest.requestText), productReference) : undefined,
      }));
    const run = await runRecoveryAgent({
      ...actor, idempotencyKey: key, source, snapshot, parentRunId: input.replyToRunId,
      turn: { id: input.conversationId, message: input.message, vehicle: updatedVehicle },
    });
    return { run, datasetRevision: parent.conversation.datasetRevision };
  }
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
  const previousResult = isObject(parent.result) ? parent.result : null;
  const qualification = isObject(previousResult?.qualification) ? previousResult.qualification : null;
  const decision = Array.isArray(previousResult?.cases) && isObject(previousResult.cases[0]) ? previousResult.cases[0] : null;
  const candidateQuestion = Array.isArray(decision?.questions) && decision.questions.includes("Which listed product should we check?");
  if (!actor.credential && /^(not sure|unknown|i (do not|don't) know)[.!]?$/i.test(input.message.trim())
    && Array.isArray(decision?.questions) && decision.questions.some((question) => typeof question === "string" && /configuration/i.test(question))) {
    const run = await runRecoveryAgent({
      ...actor, idempotencyKey: key, source: parent.input, parentRunId: input.replyToRunId,
      turn: { id: input.conversationId, message: input.message },
      snapshot: jsonObject({ ...previousResult, summary: "The configuration is still unconfirmed. Ask the customer before recommending a part." }),
    });
    return { run, datasetRevision: parent.conversation.datasetRevision };
  }
  const listed = Array.isArray(qualification?.applications) ? qualification.applications : [];
  const selection = candidateQuestion && listed.find((row) => isObject(row) && row.productReference === input.message.trim());
  const selectedProductReference = isObject(selection) ? String(selection.productReference) : undefined;
  if (candidateQuestion && !selectedProductReference) throw new RecoveryAgentRunError("SELECT_LISTED_PRODUCT", 422);
  const interpretation = isObject(parent.interpretation) ? parent.interpretation : null;
  const records = parent.input.records.map((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST"
    ? { ...row, ...facts, ...(selectedProductReference ? {
        selectedProductReference, requestedComponent: row.requestedComponent ?? interpretation?.requestedComponent ?? undefined,
        quantity: row.quantity ?? qualification?.requestedQuantity ?? undefined,
        currentConfiguration: row.currentConfiguration ?? interpretation?.currentConfiguration ?? undefined,
      } : {}), requestText: `${String(row.requestText)}\nClarification answer: ${input.message}` }
    : row);
  const inspection = parent.input.task === "CHECK_FITMENT" && typeof parent.input.productReference === "string";
  const source = { version: PARTNER_IMPORT_VERSION, records, ...(inspection ? { task: "CHECK_FITMENT", productReference: parent.input.productReference } : {}) };
  assertSourceSize(source);
  const vehicle = facts.year && isObject(parent.conversation.vehicle) && parent.conversation.vehicle.mode === "MODEL"
    ? { ...parent.conversation.vehicle, year: facts.year } as Prisma.InputJsonObject : undefined;
  const request = records.find((row) => isObject(row) && row.kind === "UNRESOLVED_REQUEST");
  const snapshot = inspection && !actor.credential && isObject(request) ? jsonObject(inspectPartsDataset({
    task: "CHECK_FITMENT", productReference: String(parent.input.productReference), records,
    vehicle: { make: String(request.make), model: String(request.model), year: typeof request.year === "number" ? request.year : undefined, vehicleVariant: typeof request.vehicleVariant === "string" ? request.vehicleVariant : undefined },
    configuration: typeof request.currentConfiguration === "string" ? request.currentConfiguration : undefined,
  })) : undefined;
  if (!snapshot) requireCompanyProviderApproval(parent.conversation.datasetRevision.classification, actor.organizationId);
  const run = await runRecoveryAgent({ ...actor, idempotencyKey: key, source, snapshot, parentRunId: input.replyToRunId, turn: { id: input.conversationId, message: input.message, vehicle } });
  return { run, datasetRevision: parent.conversation.datasetRevision };
}

export async function getEnquiryConversation(actor: Actor, conversationId: string) {
  await authorize(actor);
  const conversation = await prisma.enterpriseEnquiryConversation.findUnique({
    where: { organizationId_id: { organizationId: actor.organizationId, id: conversationId }, deletedAt: null },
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
    ...(isObject(run.result) && isObject(run.result.solution) ? { solution: run.result.solution } : {}),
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

function routingQuestion(pending: { task: "CLARIFY_INTENT"; productReference: string } | { task: "CLARIFY_PRODUCT"; productReferences: string[] }, question?: string) {
  const products = pending.task === "CLARIFY_PRODUCT" ? pending.productReferences : [];
  return jsonObject({
    summary: "One detail will help us check the right records.",
    cases: [{ status: "NEEDS_CLARIFICATION", productReference: pending.task === "CLARIFY_INTENT" ? pending.productReference : null, questions: [question ?? (products.length ? "Which listed product should we check?" : "Do you need price and stock, or vehicle compatibility?")] }],
    qualification: { applications: products.map((productReference) => ({ productReference })), stock: null, requestedQuantity: null },
  });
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

function requireCompanyProviderApproval(classification: string, organizationId: string) {
  if (classification !== "CUSTOMER") return;
  const approved = process.env.RECOVERY_AI_COMPANY_PROVIDER_ORGANIZATIONS?.split(",").map((item) => item.trim()) ?? [];
  if (process.env.RECOVERY_AI_ALLOW_COMPANY_PROVIDER !== "true" || !approved.includes(organizationId)) {
    throw new RecoveryAgentRunError("COMPANY_PROVIDER_NOT_APPROVED", 422);
  }
}
