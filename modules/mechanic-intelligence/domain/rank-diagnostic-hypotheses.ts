import type { DiagnosticObservationDefinition, MechanicArchitecture } from "./mechanic-100-family";
import { getMechanic100Family, MECHANIC_100_VERSION } from "./mechanic-100";
import { mechanic100Sources } from "./mechanic-100-sources";

export const HYPOTHESIS_RANKING_VERSION = "1.0.0";
export const HYPOTHESIS_WEIGHTS = {
  SYMPTOM: { supports: 2, contradicts: -3 },
  REPORTED_TEST: { supports: 3, contradicts: -4 },
  VERIFIED_TEST: { supports: 6, contradicts: -8 },
  PRIMARY_REFERENCE: 1,
  REVIEWED_HISTORY: 1,
} as const;

export type DiagnosticFinding = { id: string; provenance: "REPORTED" | "VERIFIED_TEST" };
export type ReviewedRepairOutcome = { hypothesisId: string; reviewReference: string };

type RankingInput = {
  familyId: string;
  safety: "IMMEDIATE" | "UNDETERMINED";
  architecture: MechanicArchitecture | null;
  requirements: "CONFIRMED" | "UNKNOWN" | "CONFLICTING";
  findings: readonly DiagnosticFinding[];
  /** References resolved by a trusted repository for the same configuration and symptom. */
  reviewedOutcomes?: readonly ReviewedRepairOutcome[];
};

const statusOrder = { SUPPORTED: 0, MIXED: 1, UNASSESSED: 2, WEAKENED: 3 } as const;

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
  if (input.requirements === "CONFLICTING" || (input.architecture && !family.architectures.includes(input.architecture))) {
    return { ...version, status: "INAPPLICABLE", candidates: [] } as const;
  }
  if (!input.architecture || input.requirements !== "CONFIRMED") {
    return { ...version, status: "NEEDS_CONFIGURATION", candidates: [], requirements: family.requirements } as const;
  }

  const findings = new Map<string, DiagnosticFinding["provenance"]>();
  for (const finding of input.findings) {
    if (findings.get(finding.id) !== "VERIFIED_TEST") findings.set(finding.id, finding.provenance);
  }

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
    return { ...version, status: "INSUFFICIENT_EVIDENCE", candidates: [] } as const;
  }

  candidates.sort((a, b) => statusOrder[a.assessment] - statusOrder[b.assessment] || b.heuristicPoints - a.heuristicPoints);
  return { ...version, status: "RANKED", candidates } as const;
}
