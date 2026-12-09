/** Evaluation-only fitment policy. Inputs are independently normalized and tenant-scoped by the caller. */
const requirementKinds = new Set([
  "MECHANICAL", "ELECTRICAL", "SOFTWARE", "DIMENSION", "OPERATING_LIMIT", "INSTALLATION",
]);
const decisions = new Set(["DIRECT", "EXCLUDED", "CANDIDATE"]);
const text = value => typeof value === "string" && value.trim() !== "";
const scalar = value => text(value) || typeof value === "boolean" || Number.isFinite(value);
const sameConfiguration = (record, configuration) =>
  record.vehicleId === configuration.vehicleId && record.configurationRevision === configuration.revision;

function authorizedSources(sources) {
  const byId = new Map();
  const duplicateIds = new Set();
  for (const source of sources) {
    if (!text(source?.id)) continue;
    if (byId.has(source.id)) duplicateIds.add(source.id);
    byId.set(source.id, source);
  }
  return record => {
    const source = byId.get(record.sourceId);
    return !duplicateIds.has(record.sourceId) && source?.status === "PUBLISHED" &&
      Number.isSafeInteger(source.revision) && source.revision > 0 && source.revision === record.sourceRevision &&
      Array.isArray(source.uses) && source.uses.includes("FITMENT");
  };
}

function checkRequirement(requirement, position, installed, facts) {
  if (requirement?.kind === "COMPANION") {
    if (!text(requirement.position) || !text(requirement.partId)) return "UNRESOLVED";
    const atPosition = installed.filter(part => part?.slot === requirement.position);
    if (atPosition.length !== 1 || atPosition[0].status !== "REVIEWED" || atPosition[0].unresolvedAttributes?.length ||
        !text(atPosition[0].part?.catalogId)) return "UNRESOLVED";
    return atPosition[0].part.catalogId === requirement.partId ? "MATCH" : "MISMATCH";
  }
  const reported = facts.filter(fact =>
    fact.key === requirement.key && fact.position === (requirement.position ?? position));
  // Compare quantities only in identical, canonical units. Mixed or unverified units
  // do not establish a mismatch or clearance.
  if (!reported.length || reported.some(fact => fact.unit !== requirement.unit || !scalar(fact.value)) ||
      new Set(reported.map(fact => fact.value)).size !== 1) return "UNRESOLVED";
  const [fact] = reported;
  if (requirement.operator === "EQ") return fact.value === requirement.value ? "MATCH" : "MISMATCH";
  if (!Number.isFinite(fact.value)) return "UNRESOLVED";
  const accepted = requirement.operator === "MIN" ? fact.value >= requirement.value : fact.value <= requirement.value;
  return accepted ? "MATCH" : "MISMATCH";
}

function validRequirement(requirement) {
  if (requirement?.kind === "COMPANION") return text(requirement.position) && text(requirement.partId);
  return requirementKinds.has(requirement?.kind) && text(requirement.key) &&
    (requirement.position === undefined || text(requirement.position)) &&
    ["EQ", "MIN", "MAX"].includes(requirement.operator) && scalar(requirement.value) &&
    (requirement.unit === undefined || text(requirement.unit)) &&
    (Number.isFinite(requirement.value) ? text(requirement.unit) :
      requirement.operator === "EQ" && requirement.kind !== "DIMENSION");
}

function qualify(assertion, installed, facts) {
  if (!Array.isArray(assertion.requirements) || !assertion.requirements.every(validRequirement)) {
    return { assertion, verdict: "UNRESOLVED", prerequisites: [{ status: "UNRESOLVED", reason: "INVALID_REQUIREMENTS" }] };
  }
  const checks = assertion.requirements.map(requirement => ({
    requirement, status: checkRequirement(requirement, assertion.position, installed, facts),
  }));
  if (checks.some(check => check.status === "MISMATCH")) {
    return { assertion, verdict: "MISMATCH", prerequisites: checks.filter(check => check.status === "MISMATCH") };
  }
  const prerequisites = checks.filter(check => check.status === "UNRESOLVED");
  return { assertion, verdict: prerequisites.length ? "UNRESOLVED" : "MATCH", prerequisites };
}

/**
 * FITMENT assertions apply to an exact reviewed configuration. SUPERSESSION and
 * INTERCHANGE point from a known predecessor to the proposed part and only nominate.
 * No score or estimated measurement can authorize installation.
 */
export function evaluateFitment(input = {}) {
  const { partId, position, previousPartId, configuration, facts = [], assertions = [], sources = [] } = input ?? {};
  const configurationRevision = configuration?.revision ?? null;
  const result = (status, details = {}) => ({
    status, configurationRevision, prerequisites: [], evidence: [], sourceRevisions: [], ...details,
  });
  if (!text(partId) || !text(position) || !text(configuration?.vehicleId) ||
      !Number.isSafeInteger(configurationRevision) || configurationRevision < 1 ||
      ![configuration.installed, facts, assertions, sources].every(Array.isArray)) return result("UNKNOWN");

  const authorized = authorizedSources(sources);
  const currentFacts = facts.filter(fact => fact && sameConfiguration(fact, configuration) && authorized(fact));
  const matching = assertions.filter(row =>
    row && text(row.id) && row.partId === partId && row.position === position && authorized(row));
  if (new Set(matching.map(row => row.id)).size !== matching.length) {
    return result("UNKNOWN", { reason: "AMBIGUOUS_ASSERTION_IDENTITY" });
  }
  const qualified = matching.filter(row => row.kind === "FITMENT" && decisions.has(row.decision) &&
    sameConfiguration(row, configuration) &&
    (row.fromPartId === undefined || text(previousPartId) && row.fromPartId === previousPartId))
    .map(row => qualify(row, configuration.installed, currentFacts));
  const nominations = matching.filter(row => ["SUPERSESSION", "INTERCHANGE"].includes(row.kind) &&
    text(previousPartId) && row.fromPartId === previousPartId);
  const direct = qualified.filter(row => row.assertion.decision === "DIRECT");
  const negative = qualified.filter(row => row.assertion.decision === "EXCLUDED" && row.verdict !== "MISMATCH");
  const complete = direct.some(row => row.verdict === "MATCH");
  const conditional = direct.some(row => row.verdict === "UNRESOLVED");
  const directMismatch = direct.length > 0 && direct.every(row => row.verdict === "MISMATCH");
  const excluded = negative.some(row => row.verdict === "MATCH");
  const candidate = nominations.length > 0 ||
    qualified.some(row => row.assertion.decision === "CANDIDATE" && row.verdict !== "MISMATCH");
  const edges = [...qualified.map(row => row.assertion), ...nominations];
  const usedFacts = currentFacts.filter(fact => qualified.some(({ assertion }) =>
    Array.isArray(assertion.requirements) && assertion.requirements.some(req =>
      validRequirement(req) && req.key === fact.key && (req.position ?? position) === fact.position)));
  const usedSources = new Map([...edges, ...usedFacts].map(row => [row.sourceId, row.sourceRevision]));
  const target = configuration.installed.filter(row => row?.slot === position);
  const unresolvedTarget = target.length > 1 || target.some(row => row.status === "DISPUTED" || row.unresolvedAttributes?.length);
  const details = {
    prerequisites: qualified.flatMap(row => row.prerequisites.map(check => ({ assertionId: row.assertion.id, ...check }))),
    evidence: edges.map(row => ({
      id: row.id, kind: row.kind, sourceId: row.sourceId, sourceRevision: row.sourceRevision,
    })),
    sourceRevisions: [...usedSources].map(([id, revision]) => ({ id, revision })),
  };

  if (excluded && complete) return result("UNKNOWN", { ...details, reason: "CONFLICTING_ASSERTIONS" });
  if (excluded || directMismatch) return result("INCOMPATIBLE", details);
  if (complete && unresolvedTarget) return result("CONDITIONAL_FIT", {
    ...details, prerequisites: [...details.prerequisites, { status: "UNRESOLVED", reason: "TARGET_CONFIGURATION_UNRESOLVED" }],
  });
  if (complete && !negative.length) return result("VERIFIED_DIRECT_FIT", details);
  if (conditional || complete && negative.length) return result("CONDITIONAL_FIT", details);
  if (candidate) return result("POTENTIAL_CANDIDATE", details);
  return result("UNKNOWN", details);
}
