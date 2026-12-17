// Isolated resolver. Definitions, source state, and evidence must come from the
// same trusted evaluation snapshot. No purchasing or repair authorization occurs here.
const jobKinds = new Set(["MAINTENANCE", "CONFIRMED_REPAIR"]);
const categories = new Set(["PART", "HARDWARE", "CONSUMABLE"]);
const necessities = new Set(["REQUIRED", "OPTIONAL"]);
const units = new Set(["each", "pair", "set", "mL", "L", "g", "kg", "mm", "cm", "m"]);
const text = value => typeof value === "string" && value.trim().length > 0;
const revision = value => Number.isSafeInteger(value) && value > 0 || text(value);

function uniqueIds(ids) {
  return Array.isArray(ids) && ids.every(text) && new Set(ids).size === ids.length;
}

function validRequirement(requirement) {
  if (!text(requirement?.id) || !text(requirement.itemId) ||
      !categories.has(requirement.category) || !necessities.has(requirement.necessity)) return false;
  const { value, unit } = requirement.quantity ?? {};
  if (!Number.isFinite(value) || value <= 0 || !units.has(unit)) return false;
  if ((requirement.category !== "CONSUMABLE" && !["each", "pair", "set"].includes(unit)) ||
      (["each", "pair", "set"].includes(unit) && !Number.isSafeInteger(value))) return false;
  return uniqueIds(requirement.prerequisiteIds);
}

function validDefinition(definition) {
  return text(definition.authority?.id) && revision(definition.authority.revision) &&
    text(definition.assembly?.slot) && text(definition.assembly.catalogId) &&
    uniqueIds(definition.prerequisiteIds) && Array.isArray(definition.requirements) &&
    definition.requirements.length > 0 &&
    definition.requirements.some(row => row?.necessity === "REQUIRED") &&
    definition.requirements.every(validRequirement) &&
    uniqueIds(definition.requirements.map(row => row.id)) &&
    uniqueIds(definition.requirements.map(row => row.itemId));
}

/** Return the exact active requirements for one reviewed installed assembly. */
export function resolveJobRequirements({
  configuration, expectedConfigurationRevision, request, definitions = [], authorities = [], evidence = [],
}) {
  const scope = {
    vehicleId: configuration?.vehicleId ?? null,
    configurationRevision: configuration?.revision ?? null,
  };
  const unresolved = (code, ids = []) => ({
    status: "UNRESOLVED",
    reasons: [{ code, ...(ids.length ? { ids } : {}) }],
    ...scope,
    requirements: [],
  });
  if (!text(scope.vehicleId) || !Number.isSafeInteger(scope.configurationRevision) || scope.configurationRevision <= 0 ||
      scope.configurationRevision !== expectedConfigurationRevision || !Array.isArray(configuration.installed)) {
    return unresolved("CONFIGURATION_REVISION_MISMATCH");
  }
  if (!text(request?.jobId) || !revision(request.revision) || !jobKinds.has(request.kind)) {
    return unresolved("INVALID_JOB_REQUEST");
  }
  const published = definitions.filter(row => row?.id === request.jobId && row.status === "PUBLISHED");
  if (published.length !== 1 || published[0].revision !== request.revision || published[0].kind !== request.kind) {
    return unresolved("JOB_REVISION_UNAVAILABLE");
  }
  const [definition] = published;
  if (!validDefinition(definition)) return unresolved("INVALID_AUTHORITATIVE_REQUIREMENTS");

  const active = authorities.filter(row => row?.id === definition.authority.id && row.status === "ACTIVE");
  if (active.length !== 1 || active[0].revision !== definition.authority.revision ||
      !Array.isArray(active[0].authorizedUses) || !active[0].authorizedUses.includes("JOB_REQUIREMENTS")) {
    return unresolved("AUTHORITY_REVISION_UNAVAILABLE");
  }
  const installed = configuration.installed.filter(part => part?.slot === definition.assembly.slot);
  if (installed.length !== 1 || !text(installed[0].id) || installed[0].status !== "REVIEWED" || installed[0].unresolvedAttributes?.length ||
      installed[0].part?.catalogId !== definition.assembly.catalogId) {
    return unresolved("INSTALLED_ASSEMBLY_UNCONFIRMED");
  }
  const [installation] = installed;

  const confirms = (id, kind) => {
    const rows = evidence.filter(row => row?.id === id);
    if (rows.length !== 1) return false;
    const [row] = rows;
    return row.kind === kind && row.status === "CONFIRMED" &&
      row.vehicleId === scope.vehicleId && row.configurationRevision === scope.configurationRevision &&
      row.installationId === installation.id && row.jobId === definition.id && row.jobRevision === definition.revision;
  };
  if (request.kind === "CONFIRMED_REPAIR" &&
      (!text(request.confirmationId) || !confirms(request.confirmationId, "REPAIR_CONFIRMATION"))) {
    return unresolved("REPAIR_CONFIRMATION_REQUIRED");
  }
  const requiredPrerequisites = new Set([
    ...definition.prerequisiteIds,
    ...definition.requirements.filter(row => row.necessity === "REQUIRED").flatMap(row => row.prerequisiteIds),
  ]);
  const missing = [...requiredPrerequisites].filter(id => !confirms(id, "JOB_PREREQUISITE"));
  if (missing.length) return unresolved("JOB_PREREQUISITES_MISSING", missing);

  return {
    status: "RESOLVED",
    reasons: [],
    ...scope,
    job: { id: definition.id, revision: definition.revision, kind: definition.kind },
    authority: { id: active[0].id, revision: active[0].revision },
    installationId: installation.id,
    requirements: definition.requirements.map(row => ({
      id: row.id,
      itemId: row.itemId,
      category: row.category,
      necessity: row.necessity,
      quantity: { value: row.quantity.value, unit: row.quantity.unit },
      prerequisiteIds: [...row.prerequisiteIds],
      missingPrerequisiteIds: row.prerequisiteIds.filter(id => !confirms(id, "JOB_PREREQUISITE")),
    })),
  };
}
