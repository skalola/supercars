import "server-only";
import { prisma } from "@/lib/prisma";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { applicationMatches, type RecoveryCasePreview } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { recoveryToolContract, recoveryToolRegistry, type RecoveryAgentTool } from "@/modules/demand-recovery/domain/agent-interpretation";
import type { RecoveryToolReceipt, RecoveryToolRequest } from "./recovery-agent-provider";

export function draftPartsEvidence(records: readonly unknown[], decision: RecoveryCasePreview, position: string | null) {
  const sourceRecords = records.filter(isRecord);
  const qualifiedRequest = sourceRecords.find((record) => record.kind === "UNRESOLVED_REQUEST");
  const applications = sourceRecords.filter((record) => record.kind === "APPLICATION" && qualifiedRequest && sameVehicle(record, qualifiedRequest)
    && normalize(record.component) === normalize(decision.requestedComponent)
    && (!decision.productReference || record.productReference === decision.productReference)
    && decision.evidenceReferences.includes(String(record.evidenceReference)))
    .slice(0, 20).map((record) => pick(record, ["productReference", "component", "make", "model", "yearStart", "yearEnd", "requiredConfiguration", "evidenceReference"]));
  const inventory = decision.productReference ? sourceRecords.find((record) => record.kind === "INVENTORY" && record.productReference === decision.productReference) : undefined;
  return {
    requestedQuantity: decision.requestedQuantity,
    configuration: typeof qualifiedRequest?.currentConfiguration === "string" ? qualifiedRequest.currentConfiguration : null,
    position,
    stock: inventory ? pick(inventory, ["availableQuantity", "unitsPerPackage", "checkedAt", "deliveryDays", "unitPriceMinor", "currency"]) : null,
    applications,
    proposedAction: decision.proposedAction,
  };
}

export async function retrievePartsToolEvidence(source: { records: readonly unknown[] }, request: Record<string, unknown>, toolRequest: RecoveryToolRequest, allowSharedCatalog: boolean) {
  const selected = new Set(toolRequest.toolPlan);
  const hasVehicleInput = Boolean(normalize(request.make) && normalize(request.model)) || Boolean(typeof request.vin === "string" && request.vin.trim());
  const resolvedVehicle = selected.has("RESOLVE_VEHICLE") && hasVehicleInput ? await resolveRequestVehicle(request) : null;
  const vehicleRequest = { ...request, make: request.make || resolvedVehicle?.make, model: request.model || resolvedVehicle?.model, year: request.year || resolvedVehicle?.year };
  const requestedComponent = typeof request.requestedComponent === "string" ? request.requestedComponent : toolRequest.requestedComponent;
  const component = normalize(requestedComponent);
  const hasApplicationInput = Boolean(component && normalize(vehicleRequest.make) && normalize(vehicleRequest.model));
  // A stock-only request still needs a matching local application to establish which SKU may be inspected.
  const needsApplications = selected.has("CHECK_APPLICATION") || selected.has("CHECK_INVENTORY");
  const fitmentRequest = { ...vehicleRequest, requestedComponent };
  let applications = hasApplicationInput && needsApplications
    ? source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "APPLICATION" && (Number.isInteger(vehicleRequest.year) ? applicationMatches(record, fitmentRequest) : normalize(record.component) === component && sameVehicle(record, vehicleRequest)))
    : [];
  if (allowSharedCatalog && !applications.length && requestedComponent && hasApplicationInput && selected.has("CHECK_APPLICATION")) {
    applications = await loadCatalogApplications(vehicleRequest, requestedComponent);
  }
  const productReferences = new Set(applications.map((record) => String(record.productReference)));
  const inventory = selected.has("CHECK_INVENTORY") && productReferences.size
    ? source.records.filter((record): record is Record<string, unknown> => isRecord(record) && record.kind === "INVENTORY" && productReferences.has(String(record.productReference)))
    : [];

  const records: Record<string, unknown>[] = [];
  const receipts: RecoveryToolReceipt[] = [];
  function collect(tool: RecoveryAgentTool, eligible: boolean, matches: Record<string, unknown>[]) {
    if (!selected.has(tool)) return;
    const returned = matches.slice(0, recoveryToolContract.maxRecords - records.length);
    records.push(...returned.map((row) => pick(row, recoveryToolRegistry[tool].fields)));
    receipts.push({
      tool, version: recoveryToolContract.version, status: !eligible ? "MISSING_PREREQUISITE" : matches.length ? "MATCHED" : "NO_MATCH",
      matchedRecords: matches.length, returnedRecords: returned.length,
    });
  }
  collect("RESOLVE_VEHICLE", hasVehicleInput, resolvedVehicle ? [vehicleRequest] : []);
  collect("CHECK_APPLICATION", hasApplicationInput, applications);
  collect("CHECK_INVENTORY", productReferences.size > 0, inventory);
  const references = records.flatMap((row) => typeof row.evidenceReference === "string" ? [row.evidenceReference] : []);
  return { records, receipts, evidenceReferences: [...new Set(references)].slice(0, recoveryToolContract.maxEvidenceReferences), ...(resolvedVehicle ? { resolvedVehicle } : {}) };
}
async function loadCatalogApplications(request: Record<string, unknown>, component: string) {
  const year = Number.isInteger(request.year) ? Number(request.year) : null;
  const compatibility = {
    make: { is: { name: { equals: String(request.make), mode: "insensitive" as const } } },
    model: { is: { name: { equals: String(request.model), mode: "insensitive" as const } } },
    ...(year ? { AND: [
      { OR: [{ yearStart: null }, { yearStart: { lte: year } }] },
      { OR: [{ yearEnd: null }, { yearEnd: { gte: year } }] },
    ] } : {}),
  };
  const parts = await prisma.performancePart.findMany({
    where: { status: "ACTIVE", catalogPublished: true, OR: [{ componentType: { contains: component, mode: "insensitive" } }, { partType: { contains: component, mode: "insensitive" } }, { name: { contains: component, mode: "insensitive" } }, { canonicalComponent: { is: { name: { contains: component, mode: "insensitive" } } } }], compatibility: { some: compatibility } },
    orderBy: { updatedAt: "desc" }, take: 10,
    select: { id: true, partNumber: true, oemPartNumber: true, componentType: true, partType: true, canonicalComponent: { select: { name: true } }, compatibility: { where: compatibility, take: 3, select: { id: true, yearStart: true, yearEnd: true, notes: true, make: { select: { name: true } }, model: { select: { name: true } } } } },
  });
  return parts.flatMap((part) => part.compatibility.map((fitment) => ({ kind: "APPLICATION", externalId: `catalog-application:${fitment.id}`, productReference: part.partNumber || part.oemPartNumber || part.id, component: part.canonicalComponent?.name || part.componentType || part.partType, make: fitment.make?.name, model: fitment.model?.name, yearStart: fitment.yearStart ?? undefined, yearEnd: fitment.yearEnd ?? undefined, requiredConfiguration: fitment.notes ?? undefined, evidenceReference: `catalog-application:${fitment.id}` })));
}
async function resolveRequestVehicle(request: Record<string, unknown>) {
  if (typeof request.make === "string" && typeof request.model === "string") return { make: request.make, model: request.model, year: Number.isInteger(request.year) ? Number(request.year) : null };
  if (typeof request.vin !== "string") return null;
  const result = await resolveVehicle({ request: { mode: "VIN", vin: request.vin }, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider });
  const candidate = result.resolution.candidate;
  return result.resolution.status === "RESOLVED" && candidate ? { make: candidate.makeName, model: candidate.modelName, year: candidate.year } : null;
}
function sameVehicle(application: Record<string, unknown>, request: Record<string, unknown>) { return normalize(application.make) === normalize(request.make) && normalize(application.model) === normalize(request.model); }
function pick(record: Record<string, unknown>, fields: readonly string[]) { return Object.fromEntries(fields.filter((field) => record[field] !== undefined).map((field) => [field, record[field]])); }
function normalize(value: unknown) { return typeof value === "string" ? value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() : ""; }
function isRecord(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }
