import type {
  MechanicEvidence,
  MechanicRecommendation,
  TechnicianFinding,
} from "./contracts";

const STRONG_CONFIDENCE = new Set(["VERIFIED", "HIGH"]);

export type RecommendationPolicyDecision =
  | { accepted: true; recommendation: MechanicRecommendation }
  | { accepted: false; reasons: string[] };

export function applyMechanicRecommendationPolicy({
  recommendation,
  evidence,
  findings = [],
}: {
  recommendation: MechanicRecommendation;
  evidence: ReadonlyArray<MechanicEvidence>;
  findings?: ReadonlyArray<TechnicianFinding>;
}): RecommendationPolicyDecision {
  const reasons: string[] = [];
  const evidenceById = new Map(evidence.map((item) => [item.id, item]));
  const referencedEvidence = recommendation.evidenceIds
    .map((id) => evidenceById.get(id))
    .filter((item): item is MechanicEvidence => Boolean(item));

  if (STRONG_CONFIDENCE.has(recommendation.confidence) && referencedEvidence.length === 0) {
    reasons.push("High-confidence recommendations require referenced evidence.");
  }
  if (recommendation.evidenceIds.some((id) => !evidenceById.has(id))) {
    reasons.push("Every evidence reference must resolve within the assessment.");
  }
  if (referencedEvidence.some((item) => item.verificationStatus === "REJECTED")) {
    reasons.push("Rejected evidence cannot support a recommendation.");
  }
  if (recommendation.kind === "CONFIRMED_FINDING") {
    const confirmed = findings.some((finding) =>
      finding.status === "CONFIRMED"
      && finding.evidenceIds.some((id) => recommendation.evidenceIds.includes(id)),
    );
    const providerEvidence = referencedEvidence.some((item) => item.sourceType === "SERVICE_PROVIDER");
    if (!confirmed || !providerEvidence) {
      reasons.push("A confirmed finding requires a confirmed technician finding and service-provider evidence.");
    }
  }
  if (recommendation.kind === "POSSIBLE_CAUSE" && recommendation.inspectionRuleIds.length === 0) {
    reasons.push("A possible cause must recommend at least one verification inspection.");
  }

  if (reasons.length > 0) return { accepted: false, reasons };
  if (recommendation.unresolvedAttributes.length === 0) {
    return { accepted: true, recommendation };
  }

  return {
    accepted: true,
    recommendation: {
      ...recommendation,
      status: "NEEDS_INFORMATION",
      priority: recommendation.priority === "IMMEDIATE" ? "HIGH" : recommendation.priority,
    },
  };
}

export function documentedHealthSummary(input: {
  maintenanceStatus: "CURRENT" | "DUE" | "OVERDUE" | "UNKNOWN";
  openInspectionCount: number;
  unresolvedHistoryGaps: number;
}) {
  return {
    maintenanceStatus: input.maintenanceStatus,
    openInspectionCount: Math.max(0, input.openInspectionCount),
    unresolvedHistoryGaps: Math.max(0, input.unresolvedHistoryGaps),
    mechanicalHealthScore: null,
    disclosure: "This summarizes documented maintenance and inspections; it is not a diagnosis of mechanical condition.",
  } as const;
}
