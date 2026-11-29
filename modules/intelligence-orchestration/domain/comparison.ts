import type { IntelligenceEvaluation } from "./contracts";

export type EvaluationBaseline = {
  label: string;
  codes: string[];
  evidenceIds: string[];
};

export function compareIntelligenceEvaluation(evaluation: IntelligenceEvaluation, baseline: EvaluationBaseline) {
  const actualCodes = new Set(evaluation.codes);
  const expectedCodes = new Set(baseline.codes);
  const actualEvidence = new Set(evaluation.evidence.map((item) => item.id));
  const matchedCodes = baseline.codes.filter((code) => actualCodes.has(code));
  const missingCodes = baseline.codes.filter((code) => !actualCodes.has(code));
  const additionalCodes = evaluation.codes.filter((code) => !expectedCodes.has(code));
  const missingEvidenceIds = baseline.evidenceIds.filter((id) => !actualEvidence.has(id));
  return {
    baselineLabel: baseline.label,
    matchedCodes,
    missingCodes,
    additionalCodes,
    missingEvidenceIds,
    exactCodeMatch: missingCodes.length === 0 && additionalCodes.length === 0,
    evidenceCoverage: baseline.evidenceIds.length === 0
      ? 1
      : (baseline.evidenceIds.length - missingEvidenceIds.length) / baseline.evidenceIds.length,
  };
}

export function createEvaluationSummary(evaluation: IntelligenceEvaluation, baseline?: EvaluationBaseline) {
  return {
    reportVersion: "1.0.0",
    generatedAt: new Date().toISOString(),
    product: evaluation.product,
    vehicle: evaluation.vehicle,
    disposition: evaluation.disposition,
    codes: evaluation.codes,
    recommendationCount: evaluation.recommendations.length,
    evidenceIds: evaluation.evidence.map((item) => item.id),
    unresolvedAttributes: evaluation.unresolvedAttributes,
    comparison: baseline ? compareIntelligenceEvaluation(evaluation, baseline) : null,
    disclosure: "This report summarizes documented evidence and deterministic evaluation; it is not a mechanical diagnosis.",
  };
}
