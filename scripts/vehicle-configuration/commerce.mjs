import { prepareInternalDraftQuote } from "../../modules/demand-recovery/domain/internal-draft-quote.ts";
import { authenticateEnterpriseRequest } from "../../modules/enterprise/application/authenticate-api-client.ts";
import { physicalActionSafety } from "../../modules/mechanic-intelligence/domain/physical-action-safety.ts";
import { assessPhysicalSafety, verifyProtectivePublication } from "../mechanic-transfer/physical-safety-assessment.mjs";
import { canAccessEnterpriseResource } from "../../modules/enterprise/domain/access-scopes.ts";
import { canAccessManufacturer } from "../../modules/enterprise/domain/api-client.ts";
import { resolveVehicle } from "../../modules/vehicle-resolution/application/resolve-vehicle.ts";
import { currentConfiguration, reviseConfiguration } from "./configuration.mjs";
import { evaluateFitment } from "./fitment.mjs";
import { resolveJobRequirements } from "./jobs.mjs";

const readinessScopes = [
  "VEHICLE_RESOLUTION", "OWNER_DATA", "FITMENT_EVALUATION", "MAINTENANCE_INTELLIGENCE", "MECHANIC_INTELLIGENCE",
];

const zeroInference = { calls: 0, tokens: 0, costMinor: 0 };

/** Isolated composition using authenticated test principals and authorized snapshot adapters. */
export async function prepareVehicleCommerce(input, dependencies) {
  const blocked = reason => ({ status: "BLOCKED", reason, inference: zeroInference });
  const auth = await authenticateEnterpriseRequest({
    authorization: input.authorization, resource: "PARTS_ENQUIRY_EXECUTION",
    repository: dependencies.clients, verifySecret: dependencies.verifySecret, now: dependencies.now,
  });
  if (!auth.ok) return blocked(auth.code);
  const principal = auth.principal;
  if (principal.environment !== "test" || !readinessScopes.every(resource => canAccessEnterpriseResource(principal.scopes, resource))) {
    return blocked("CONFIGURATION_SCOPE_REQUIRED");
  }
  const snapshot = await dependencies.readSnapshot(principal.tenantId, input.vehicleId);
  if (!snapshot || snapshot.tenantId !== principal.tenantId || snapshot.vehicleId !== input.vehicleId ||
    snapshot.vin !== input.vin || snapshot.journal.vehicleId !== input.vehicleId ||
    (typeof snapshot.manufacturerSlug !== "string" || !canAccessManufacturer(principal, snapshot.manufacturerSlug))) return blocked("VEHICLE_NOT_AVAILABLE");
  if (!Array.isArray(snapshot.safetyObservations) || !snapshot.safetyObservations.every(value => typeof value === "string")) {
    return blocked("SAFETY_CONTEXT_UNAVAILABLE");
  }
  const guidance = physicalActionSafety(snapshot.safetyObservations);
  if (guidance) return { ...blocked("SAFETY_FIRST"), guidance };
  if (snapshot.safetyAction?.kind !== "REMOTE_REVIEW" || snapshot.safetyAction.subject !== input.vehicleId) {
    return blocked("SAFETY_CONTEXT_UNAVAILABLE");
  }
  const admission = assessPhysicalSafety({ observations: snapshot.safetyObservations, action: snapshot.safetyAction });
  if (admission.disposition !== "NO_PROTECTION_REQUIRED_FOR_ACTION") return blocked("SAFETY_FIRST");
  const { resolution } = await resolveVehicle({ request: { mode: "VIN", vin: input.vin }, ...dependencies.vehicle });
  if (!resolution.candidate || resolution.status !== "RESOLVED" || resolution.candidate.match === "PARTIAL" ||
    snapshot.manufacturerSlug !== resolution.candidate.makeSlug) return blocked("IDENTITY_UNRESOLVED");
  const configuration = currentConfiguration(snapshot.journal);
  if (configuration.factory.modelId !== resolution.candidate.modelId ||
    configuration.factory.year !== resolution.candidate.year) return blocked("IDENTITY_CONFLICT");
  const requirements = resolveJobRequirements({
    ...snapshot.jobs, configuration, expectedConfigurationRevision: input.expectedRevision, request: input.request,
  });
  if (requirements.status !== "RESOLVED") return blocked(requirements.reasons[0]?.code ?? "JOB_UNRESOLVED");
  const lines = [];
  for (const item of requirements.requirements.filter(line => line.necessity === "REQUIRED")) {
    const position = snapshot.itemPositions[item.itemId];
    if (!position) return blocked("FITMENT_POSITION_MISSING");
    const fitment = evaluateFitment({ ...snapshot.fitment, partId: item.itemId, position, configuration });
    if (fitment.status !== "VERIFIED_DIRECT_FIT") return blocked(fitment.status);
    const offers = snapshot.offers.filter(offer => offer.partId === item.itemId &&
      offer.unit === item.quantity.unit && offer.available >= item.quantity.value && Boolean(offer.evidenceId?.trim()));
    if (offers.length !== 1) return blocked("INVENTORY_UNRESOLVED");
    const [offer] = offers;
    const draft = prepareInternalDraftQuote(item.itemId, [
      requirements.authority.id + "@" + requirements.authority.revision,
      offer.evidenceId,
    ], {
      type: "PREPARE_DRAFT_QUOTE", approval: "REQUIRED", execution: "BLOCKED",
      quantity: item.quantity.value, price: { amountMinor: offer.amountMinor, currency: offer.currency },
      inventoryCheckedAt: offer.checkedAt, deliveryDays: offer.leadDays,
    }, dependencies.now);
    if (!draft) return blocked("DRAFT_REVALIDATION_FAILED");
    lines.push({ requirementId: item.id, unit: item.quantity.unit, evidence: fitment.evidence, sourceRevisions: fitment.sourceRevisions, draft });
  }
  const publication = verifyProtectivePublication(admission);
  if (publication.status !== "NO_PROTECTION_CONTROLS_REQUIRED") return blocked("SAFETY_FIRST");
  if (new Set(lines.map(({ draft }) => draft.currency)).size !== 1) return blocked("MIXED_CURRENCY");
  return {
    status: "INTERNAL_DRAFT", execution: "BLOCKED", tenantId: principal.tenantId, configurationRevision: configuration.revision,
    vehicleId: configuration.vehicleId, job: requirements.job, authority: requirements.authority, lines, inference: zeroInference,
  };
}

/** An authenticated, independently admitted update is separate from a quote or booking. */
export async function appendReviewedCommerceConfiguration(input, dependencies) {
  const auth = await authenticateEnterpriseRequest({
    authorization: input.authorization, resource: "VEHICLE_EVENT_WRITE", repository: dependencies.clients,
    verifySecret: dependencies.verifySecret, now: dependencies.now,
  });
  if (!auth.ok || auth.principal.environment !== "test" ||
    !canAccessEnterpriseResource(auth.principal.scopes, "OWNER_DATA")) return null;
  const tenantId = auth.principal.tenantId;
  const snapshot = await dependencies.readSnapshot(tenantId, input.vehicleId);
  if (!snapshot || snapshot.tenantId !== tenantId || snapshot.vehicleId !== input.vehicleId ||
    snapshot.journal.vehicleId !== input.vehicleId || (typeof snapshot.manufacturerSlug !== "string" || !canAccessManufacturer(auth.principal, snapshot.manufacturerSlug)) ||
    currentConfiguration(snapshot.journal).revision !== input.expectedRevision) return null;
  const change = await dependencies.readAdmittedChange(tenantId, input.vehicleId, input.expectedRevision, input.changeId);
  return change ? reviseConfiguration(snapshot.journal, { expectedRevision: input.expectedRevision, change }) : null;
}
