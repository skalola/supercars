/** Deterministic selection over independently verified, normalized specification records. */
export type SpecificationUse = "INTERNAL_RESEARCH" | "NONCOMMERCIAL_EVALUATION" |
  "PRIVATE_CUSTOMER" | "TENANT_AUTHORIZED" | "PUBLIC_ASSISTANT" | "COMMERCIAL_API";

export type SpecificationGrant =
  | { use: "PRIVATE_CUSTOMER"; tenantId: string; customerId: string }
  | { use: "TENANT_AUTHORIZED"; tenantId: string; customerId?: never }
  | { use: Exclude<SpecificationUse, "PRIVATE_CUSTOMER" | "TENANT_AUTHORIZED">; tenantId?: never; customerId?: never };

export type FastenerSourceRevision = {
  id: string;
  revision: string;
  state: "PUBLISHED" | "WITHDRAWN" | "QUARANTINED";
  grants: readonly SpecificationGrant[];
};

const conditionKeys = ["engineId", "transmissionId", "axleId", "brakePackageId"] as const;
type ConditionKey = typeof conditionKeys[number];
type ConditionValues = Partial<Record<ConditionKey, string>>;

export type FastenerSpecification = {
  id: string;
  state: "PUBLISHED" | "WITHDRAWN" | "QUARANTINED";
  independentlyVerified: boolean;
  source: { id: string; revision: string; locator: string; evidenceSha256: string };
  grants: readonly SpecificationGrant[];
  applicability: ConditionValues & {
    makeId: string;
    modelId: string;
    years: { first: number; last: number };
    production?: { first: string; last: string };
    componentId: string;
    componentPosition: string;
    fastenerId: string;
    installedPartId: string;
    configuration: "FACTORY" | "MODIFIED";
    fastenerCondition: "NEW" | "REUSED";
  };
  tightening: {
    lubrication: "DRY" | "SPECIFIED_LUBRICANT";
    lubricant?: string;
    singleUse: boolean;
    sequence: readonly string[];
    stages: readonly TighteningStage[];
  };
};

type TighteningStage =
  | { kind: "TORQUE"; value: number; unit: "N·m" }
  | { kind: "ANGLE"; value: number; unit: "deg" };

export type FastenerQuestion = {
  vehicle: ConditionValues & {
    revision: number;
    makeId?: string;
    modelId?: string;
    year?: number;
    productionDate?: string;
  };
  installed?: {
    verified: boolean;
    vehicleRevision: number;
    componentId?: string;
    componentPosition?: string;
    fastenerId?: string;
    installedPartId?: string;
    configuration?: "FACTORY" | "MODIFIED";
    fastenerCondition?: "NEW" | "REUSED";
  };
};

type Evidence = FastenerSpecification["source"] & { assertionId: string };
type Missing = ConditionKey | "makeId" | "modelId" | "year" | "productionDate" | "vehicleRevision" |
  "reviewedInstalledConfiguration" | "componentId" | "componentPosition" | "fastenerId" |
  "installedPartId" | "configuration" | "fastenerCondition";

export type SpecificationResult =
  | { status: "VERIFIED"; vehicleRevision: number; tightening: FastenerSpecification["tightening"]; evidence: Evidence[] }
  | { status: "MISSING_PREREQUISITES"; missing: Missing[] }
  | { status: "CONFLICTING_EVIDENCE"; evidence: Evidence[] }
  | { status: "NO_VERIFIED_SPECIFICATION" };

const nonempty = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const validYear = (year: unknown): year is number => typeof year === "number" && Number.isSafeInteger(year) && year > 0;
function date(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function permitsSpecification(grants: readonly SpecificationGrant[], context: SpecificationGrant) {
  switch (context.use) {
    case "PRIVATE_CUSTOMER":
      if (!nonempty(context.tenantId) || !nonempty(context.customerId)) return false;
      break;
    case "TENANT_AUTHORIZED":
      if (!nonempty(context.tenantId) || context.customerId !== undefined) return false;
      break;
    case "INTERNAL_RESEARCH":
    case "NONCOMMERCIAL_EVALUATION":
    case "PUBLIC_ASSISTANT":
    case "COMMERCIAL_API":
      if (context.tenantId !== undefined || context.customerId !== undefined) return false;
      break;
    default:
      return false;
  }
  return grants.some(grant => grant.use === context.use
    && grant.tenantId === context.tenantId && grant.customerId === context.customerId);
}

function validRecord(row: FastenerSpecification) {
  const { applicability, tightening, source } = row;
  const { production, years } = applicability;
  return !!(nonempty(row.id) && nonempty(source.id) && nonempty(source.revision) && nonempty(source.locator)
    && /^[0-9a-f]{64}$/.test(source.evidenceSha256)
    && [applicability.makeId, applicability.modelId, applicability.componentId, applicability.componentPosition,
      applicability.fastenerId, applicability.installedPartId].every(nonempty)
    && ["FACTORY", "MODIFIED"].includes(applicability.configuration)
    && ["NEW", "REUSED"].includes(applicability.fastenerCondition)
    && conditionKeys.every(key => applicability[key] === undefined || nonempty(applicability[key]))
    && validYear(years.first) && validYear(years.last) && years.first <= years.last
    && (!production || date(production.first) && date(production.last) && production.first <= production.last)
    && (tightening.lubrication === "DRY" && tightening.lubricant === undefined
      || tightening.lubrication === "SPECIFIED_LUBRICANT" && nonempty(tightening.lubricant))
    && typeof tightening.singleUse === "boolean" && (!tightening.singleUse || applicability.fastenerCondition === "NEW")
    && tightening.sequence.length && tightening.sequence.every(nonempty)
    && new Set(tightening.sequence).size === tightening.sequence.length
    && tightening.stages[0]?.kind === "TORQUE"
    && tightening.stages.every(stage => Number.isFinite(stage.value) && stage.value > 0
      && (stage.kind === "TORQUE" && stage.unit === "N·m" || stage.kind === "ANGLE" && stage.unit === "deg")));
}

function signature(tightening: FastenerSpecification["tightening"]) {
  return JSON.stringify([tightening.lubrication, tightening.lubricant, tightening.singleUse, tightening.sequence,
    tightening.stages.map(stage => [stage.kind, stage.value, stage.unit])]);
}

export function selectVerifiedFastenerSpecification({
  question, context, sources, assertions,
}: {
  question: FastenerQuestion;
  context: SpecificationGrant;
  sources: readonly FastenerSourceRevision[];
  assertions: readonly FastenerSpecification[];
}): SpecificationResult {
  const { vehicle, installed } = question;
  const missing: Missing[] = [];
  if (!validYear(vehicle.revision)) missing.push("vehicleRevision");
  if (!nonempty(vehicle.makeId)) missing.push("makeId");
  if (!nonempty(vehicle.modelId)) missing.push("modelId");
  if (!validYear(vehicle.year)) missing.push("year");
  if (installed?.verified !== true || installed.vehicleRevision !== vehicle.revision) missing.push("reviewedInstalledConfiguration");
  for (const key of ["componentId", "componentPosition", "fastenerId", "installedPartId", "configuration", "fastenerCondition"] as const) {
    if (!nonempty(installed?.[key])) missing.push(key);
  }
  if (missing.length) return { status: "MISSING_PREREQUISITES", missing };

  const allowed = new Map<string, FastenerSourceRevision>();
  const ambiguous = new Set<string>();
  const revisionIdentities = new Set<string>();
  const disputed = new Set<string>();
  for (const source of sources) {
    const identity = JSON.stringify([source.id, source.revision]);
    if (revisionIdentities.has(identity)) disputed.add(identity);
    revisionIdentities.add(identity);
    if (source.state !== "PUBLISHED") continue;
    if (allowed.has(source.id)) ambiguous.add(source.id);
    allowed.set(source.id, source);
  }

  const matches: FastenerSpecification[] = [];
  for (const row of assertions) {
    const source = allowed.get(row.source.id);
    if (row.independentlyVerified !== true || row.state !== "PUBLISHED" || !source || ambiguous.has(source.id)
        || source.revision !== row.source.revision || disputed.has(JSON.stringify([source.id, source.revision]))
        || !permitsSpecification(source.grants, context)
        || !permitsSpecification(row.grants, context) || !validRecord(row)) continue;
    const scope = row.applicability;
    if (scope.makeId !== vehicle.makeId || scope.modelId !== vehicle.modelId
      || vehicle.year! < scope.years.first || vehicle.year! > scope.years.last
      || scope.componentId !== installed?.componentId || scope.componentPosition !== installed?.componentPosition
      || scope.fastenerId !== installed?.fastenerId || scope.installedPartId !== installed?.installedPartId
      || scope.fastenerCondition !== installed?.fastenerCondition || scope.configuration !== installed?.configuration
      || conditionKeys.some(key => scope[key] !== undefined && nonempty(vehicle[key]) && scope[key] !== vehicle[key])
      || scope.production && date(vehicle.productionDate)
        && (vehicle.productionDate < scope.production.first || vehicle.productionDate > scope.production.last)) continue;
    const unresolved: Missing[] = conditionKeys.filter(key => scope[key] !== undefined && !nonempty(vehicle[key]));
    if (scope.production && !date(vehicle.productionDate)) unresolved.push("productionDate");
    if (unresolved.length) missing.push(...unresolved);
    else matches.push(row);
  }
  if (missing.length) return { status: "MISSING_PREREQUISITES", missing: [...new Set(missing)].sort() };
  if (!matches.length) return { status: "NO_VERIFIED_SPECIFICATION" };
  const evidence = matches.map(({ id: assertionId, source: { id, revision, locator, evidenceSha256 } }) =>
    ({ assertionId, id, revision, locator, evidenceSha256 })).sort((a, b) => a.assertionId.localeCompare(b.assertionId));
  if (new Set(matches.map(row => signature(row.tightening))).size !== 1) {
    return { status: "CONFLICTING_EVIDENCE", evidence };
  }
  return { status: "VERIFIED", vehicleRevision: vehicle.revision, tightening: matches[0].tightening, evidence };
}
