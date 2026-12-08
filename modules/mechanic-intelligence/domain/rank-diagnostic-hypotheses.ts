import { chargingComparisonMeetsRequirement, type ChargingSessionComparison } from "./charging-session-evidence";
import type { DiagnosticComponentComparisonRequirement, DiagnosticMeasurementRequirement, DiagnosticObservationDefinition, DiagnosticReadingRequirement, MechanicArchitecture, MechanicTransmission } from "./mechanic-100-family";
import { getMechanic100Family, MECHANIC_100_VERSION } from "./mechanic-100";
import { mechanic100Sources } from "./mechanic-100-sources";

export const HYPOTHESIS_RANKING_VERSION = "1.12.0";
export const HYPOTHESIS_WEIGHTS = {
  SYMPTOM: { supports: 2, contradicts: -3 },
  REPORTED_TEST: { supports: 3, contradicts: -4 },
  VERIFIED_TEST: { supports: 6, contradicts: -8 },
  PRIMARY_REFERENCE: 1,
  REVIEWED_HISTORY: 1,
} as const;

export type DiagnosticMeasurementSet = {
  conditions: readonly string[];
  readings: readonly {
    id: string; unit: string; value: number; limit: number;
    /** Reference to the already-resolved limit for this configuration and test. */
    limitReference: string;
  }[];
};

export type DiagnosticFinding = {
  id: string;
  provenance: "REPORTED" | "VERIFIED_TEST";
  measurement?: DiagnosticMeasurementSet;
  chargingComparison?: ChargingSessionComparison;
  testConditions?: readonly string[];
  componentComparison?: {
    conditions: readonly string[];
    originalCylinder: number;
    destinationCylinder: number;
    observedCylinders: readonly number[];
  };
};
export type ReviewedRepairOutcome = { hypothesisId: string; reviewReference: string };

type RankingInput = {
  familyId: string;
  safety: "IMMEDIATE" | "UNDETERMINED";
  architecture: MechanicArchitecture | null;
  transmission?: MechanicTransmission;
  requirements: "CONFIRMED" | "UNKNOWN" | "CONFLICTING";
  findings: readonly DiagnosticFinding[];
  /** References resolved by a trusted repository for the same configuration and symptom. */
  reviewedOutcomes?: readonly ReviewedRepairOutcome[];
};

const statusOrder = { SUPPORTED: 0, MIXED: 1, UNASSESSED: 2, WEAKENED: 3 } as const;

function resolveReading(measurement: DiagnosticMeasurementSet, { id, unit, maximumPossibleValue = Infinity }: DiagnosticReadingRequirement) {
  const matches = measurement.readings.filter((reading) => reading.id === id);
  if (matches.length !== 1) return undefined;
  const [reading] = matches;
  if (reading.unit !== unit || !Number.isFinite(reading.value) || reading.value < 0 || reading.value > maximumPossibleValue
    || !Number.isFinite(reading.limit) || reading.limit < 0 || reading.limit > maximumPossibleValue
    || !reading.limitReference.trim()) return undefined;
  return reading;
}

function measurementMeetsRequirement(requirement: DiagnosticMeasurementRequirement, measurement?: DiagnosticMeasurementSet) {
  if (!measurement || !requirement.conditions.every((condition) => measurement.conditions.includes(condition))) return false;
  for (const prerequisite of requirement.prerequisiteMinimums ?? []) {
    const reading = resolveReading(measurement, prerequisite);
    if (!reading || reading.value < reading.limit) return false;
  }
  const readings = [];
  for (const required of requirement.readings) {
    const reading = resolveReading(measurement, required);
    if (!reading) return false;
    readings.push(reading);
  }
  if (!readings.length) return false;
  switch (requirement.comparison) {
    case "ANY_ABOVE_MAXIMUM": return readings.some(({ value, limit }) => value > limit);
    case "ALL_ABOVE_MAXIMUM": return readings.every(({ value, limit }) => value > limit);
    case "ALL_AT_OR_BELOW_MAXIMUM": return readings.every(({ value, limit }) => value <= limit);
    case "ANY_BELOW_MINIMUM": return readings.some(({ value, limit }) => value < limit);
    case "ALL_AT_OR_ABOVE_MINIMUM": return readings.every(({ value, limit }) => value >= limit);
    case "ANY_AT_OR_ABOVE_UPPER_THRESHOLD": return readings.some(({ value, limit }) => value >= limit);
    case "ALL_BELOW_UPPER_THRESHOLD": return readings.every(({ value, limit }) => value < limit);
  }
}

function componentComparisonMeetsRequirement(
  requirement: DiagnosticComponentComparisonRequirement,
  comparison?: DiagnosticFinding["componentComparison"],
) {
  if (!comparison || !requirement.conditions.every((condition) => comparison.conditions.includes(condition))) return false;
  const { originalCylinder, destinationCylinder, observedCylinders } = comparison;
  if (!Number.isInteger(originalCylinder) || originalCylinder < 1
    || !Number.isInteger(destinationCylinder) || destinationCylinder < 1 || destinationCylinder === originalCylinder
    || observedCylinders.length !== 1) return false;
  return observedCylinders[0] === (requirement.outcome === "FOLLOWED_COMPONENT" ? destinationCylinder : originalCylinder);
}

function explainObservation(
  observation: DiagnosticObservationDefinition,
  direction: "supports" | "contradicts",
  findings: ReadonlyMap<string, DiagnosticFinding["provenance"]>,
) {
  const provenance = findings.get(observation.id);
  if (!provenance) return [];
  const basis = observation.kind === "SYMPTOM" ? "SYMPTOM" : provenance === "VERIFIED_TEST" ? "VERIFIED_TEST" : "REPORTED_TEST";
  return [{ ...observation, direction, basis, weight: HYPOTHESIS_WEIGHTS[basis][direction] }];
}

export function rankDiagnosticHypotheses(input: RankingInput) {
  const version = { rankingVersion: HYPOTHESIS_RANKING_VERSION, catalogVersion: MECHANIC_100_VERSION };
  if (input.safety === "IMMEDIATE") return { ...version, status: "SAFETY_FIRST", candidates: [] } as const;
  const entry = getMechanic100Family(input.familyId);
  if (entry?.status !== "SOURCE_BACKED") return { ...version, status: "UNSUPPORTED_FAMILY", candidates: [] } as const;
  const { family } = entry;
  if (input.requirements === "CONFLICTING" || (input.architecture && !family.architectures.includes(input.architecture))
    || (family.transmission && input.transmission && family.transmission !== input.transmission)) {
    return { ...version, status: "INAPPLICABLE", candidates: [] } as const;
  }
  if (!input.architecture || input.requirements !== "CONFIRMED" || (family.transmission && !input.transmission)) {
    return { ...version, status: "NEEDS_CONFIGURATION", candidates: [], requirements: family.requirements } as const;
  }

  const context = family.contextObservations ?? [];
  const observations = family.hypotheses.flatMap(({ supports, contradicts }) => [...supports, ...contradicts]);
  const definitions = new Map([...observations, ...context].map((observation) => [observation.id, observation] as const));
  const findings = new Map<string, DiagnosticFinding["provenance"]>();
  const withheld = new Set<string>();
  for (const finding of input.findings) {
    const definition = definitions.get(finding.id);
    const measurement = definition?.measurementRequirement;
    const comparison = definition?.componentComparisonRequirement;
    const chargingComparison = definition?.chargingComparisonRequirement;
    if ((definition?.requiresVerifiedTest && finding.provenance !== "VERIFIED_TEST")
      || (measurement && !measurementMeetsRequirement(measurement, finding.measurement))
      || (comparison && !componentComparisonMeetsRequirement(comparison, finding.componentComparison))
      || (chargingComparison && !chargingComparisonMeetsRequirement(chargingComparison, finding.chargingComparison))
      || definition?.requiredTestConditions?.some((condition) => !finding.testConditions?.includes(condition))) {
      withheld.add(finding.id);
      continue;
    }
    if (findings.get(finding.id) !== "VERIFIED_TEST") findings.set(finding.id, finding.provenance);
  }
  const withheldFindingIds = [...withheld].filter((id) => !findings.has(id));
  // Preserve the distinction between a proposed explanation and an observation
  // admitted under the applicable procedure. A proposed outcome cannot rank itself.
  const pendingTests = !withheldFindingIds.length ? [] : family.hypotheses.flatMap(hypothesis => {
    const predictions = [
      ...hypothesis.supports.map(observation => ({ observation, direction: "supports" as const })),
      ...hypothesis.contradicts.map(observation => ({ observation, direction: "contradicts" as const })),
    ];
    return predictions.flatMap(({ observation, direction }) => {
      if (!withheldFindingIds.includes(observation.id)) return [];
      return [{ hypothesisId: hypothesis.id, findingId: observation.id, direction,
        predictedOutcome: observation.description, sources: hypothesis.sources,
        requiredConditions: observation.requiredTestConditions ?? [],
        measurementRequirement: observation.measurementRequirement,
        componentComparisonRequirement: observation.componentComparisonRequirement,
        chargingComparisonRequirement: observation.chargingComparisonRequirement,
        requiresVerifiedTest: observation.requiresVerifiedTest === true,
      }];
    });
  });
  const contextFindings = context.flatMap(({ id, description, sources }) => {
    const provenance = findings.get(id);
    return provenance ? [{ id, description, sources, provenance }] : [];
  });
  const evidenceStatus = {
    ...(withheldFindingIds.length ? { withheldFindingIds, pendingTests } : {}),
    ...(contextFindings.length ? { contextFindings } : {}),
  };

  const candidates = family.hypotheses.map((hypothesis) => {
    const supporting = hypothesis.supports.flatMap((observation) => explainObservation(observation, "supports", findings));
    const contradicting = hypothesis.contradicts.flatMap((observation) => explainObservation(observation, "contradicts", findings));
    let assessment: keyof typeof statusOrder = "UNASSESSED";
    if (supporting.length) assessment = contradicting.length ? "MIXED" : "SUPPORTED";
    else if (contradicting.length) assessment = "WEAKENED";
    const evidence = [...supporting, ...contradicting];
    const primaryReference = assessment === "SUPPORTED" && hypothesis.sources.some((id) => {
      const type = mechanic100Sources[id].sourceType;
      return type === "OEM" || type === "PART_MANUFACTURER";
    }) ? HYPOTHESIS_WEIGHTS.PRIMARY_REFERENCE : 0;
    const reviewed = assessment === "SUPPORTED"
      ? input.reviewedOutcomes?.find(({ hypothesisId, reviewReference }) => hypothesisId === hypothesis.id && reviewReference.trim())
      : undefined;

    return {
      id: hypothesis.id,
      description: hypothesis.description,
      assessment,
      evidence,
      sources: hypothesis.sources,
      checkIds: family.checks.filter(({ distinguishes }) => distinguishes.includes(hypothesis.id)).map(({ id }) => id),
      referenceWeight: primaryReference,
      reviewedOutcome: reviewed && { reference: reviewed.reviewReference, weight: HYPOTHESIS_WEIGHTS.REVIEWED_HISTORY },
      heuristicPoints: evidence.reduce((sum, { weight }) => sum + weight, primaryReference)
        + (reviewed ? HYPOTHESIS_WEIGHTS.REVIEWED_HISTORY : 0),
    };
  });
  if (!candidates.some(({ evidence }) => evidence.length)) {
    return { ...version, ...evidenceStatus, status: "INSUFFICIENT_EVIDENCE", candidates: [] } as const;
  }

  candidates.sort((a, b) => statusOrder[a.assessment] - statusOrder[b.assessment] || b.heuristicPoints - a.heuristicPoints);
  return { ...version, ...evidenceStatus, status: "RANKED", candidates } as const;
}
