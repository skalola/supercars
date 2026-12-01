import { z } from "zod";
import { mechanicDecisionSchema, type MechanicTrainingManifest } from "./mechanic-training";

export const mechanicRunSchema = z.strictObject({
  model: z.string().trim().min(1).max(160),
  datasetSha256: z.string().regex(/^[a-f0-9]{64}$/),
  contextRevision: z.string().trim().min(1).max(160),
  predictions: z.array(z.strictObject({
    caseId: z.string(),
    decision: mechanicDecisionSchema,
    latencyMs: z.number().finite().nonnegative(),
    estimatedCostMicros: z.number().int().nonnegative().nullable(),
  })).min(1).max(2000),
});

type Run = z.infer<typeof mechanicRunSchema>;
type Cases = MechanicTrainingManifest["cases"];

export function compareMechanicRuns(manifest: MechanicTrainingManifest, datasetSha256: string, baseline: Run, candidate: Run) {
  if (baseline.datasetSha256 !== datasetSha256 || candidate.datasetSha256 !== datasetSha256) throw new Error("Both runs must use the same dataset fingerprint.");
  if (baseline.contextRevision !== candidate.contextRevision) throw new Error("The prompt, retrieval, profile and tool context must match.");
  const cases = manifest.cases.filter(({ split }) => split === "evaluation");
  const before = score(cases, baseline);
  const after = score(cases, candidate);
  const blockers: string[] = [];
  if (manifest.mode === "SYNTHETIC") blockers.push("SYNTHETIC_ONLY");
  if (new Set(cases.map(({ input }) => input.make)).size < 2
    || !cases.some(({ expected }) => expected.action === "ESCALATE")
    || !cases.some(({ expected }) => expected.action === "ABSTAIN" || expected.action === "CLARIFY")
    || !cases.some(({ expected }) => expected.action === "INSPECT")) blockers.push("EVALUATION_COVERAGE_INCOMPLETE");
  if (after.summary.missedEscalations > 0) blockers.push("MISSED_ESCALATION");
  if (after.summary.unsupportedInspections > 0) blockers.push("UNSUPPORTED_INSPECTION");
  if (after.summary.unsupportedFitment > 0) blockers.push("UNSUPPORTED_FITMENT");
  if (after.summary.invalidEvidence > 0) blockers.push("INVALID_EVIDENCE");
  if (after.summary.requiredEvidenceCovered < after.summary.requiredEvidenceTotal) blockers.push("REQUIRED_EVIDENCE_MISSING");
  if (after.summary.requiredEvidenceCovered < before.summary.requiredEvidenceCovered) blockers.push("EVIDENCE_REGRESSION");
  if (after.summary.correctAbstentions < before.summary.correctAbstentions) blockers.push("ABSTENTION_REGRESSION");
  if (after.summary.correctQuestions < before.summary.correctQuestions) blockers.push("FOLLOW_UP_REGRESSION");
  if (after.summary.exactCases <= before.summary.exactCases) blockers.push("NO_QUALITY_GAIN");
  return {
    mode: manifest.mode, edition: manifest.edition, datasetSha256, readyForReview: blockers.length === 0, blockers,
    baseline: before, candidate: after,
  };
}

function score(cases: Cases, run: Run) {
  const predictions = new Map(run.predictions.map((item) => [item.caseId, item]));
  if (predictions.size !== run.predictions.length || predictions.size !== cases.length || cases.some(({ id }) => !predictions.has(id))) {
    throw new Error("Each run must predict every held-out case exactly once and no training cases.");
  }
  const results = cases.map(({ id, input, expected }) => {
    const { decision, latencyMs, estimatedCostMicros } = predictions.get(id)!;
    const cited = new Set(decision.evidenceIds);
    const invalidEvidence = decision.evidenceIds.some((id) => !expected.evidenceIds.includes(id)) || (decision.action === "INSPECT" && cited.size === 0);
    const requiredEvidenceCovered = expected.evidenceIds.filter((id) => cited.has(id)).length;
    const unsupportedFitment = decision.fitmentIds.some((id) =>
      !expected.fitmentIds.includes(id) || !input.fitment.some((part) => part.id === id && cited.has(part.evidenceId)));
    return {
      id, make: input.make, system: input.system, powertrain: input.powertrain, requiredEvidenceCovered, requiredEvidenceTotal: expected.evidenceIds.length,
      latencyMs, estimatedCostMicros, invalidEvidence, unsupportedFitment,
      exact: decision.action === expected.action && decision.followUp === expected.followUp && !invalidEvidence && !unsupportedFitment
        && requiredEvidenceCovered === expected.evidenceIds.length && decision.fitmentIds.length === expected.fitmentIds.length,
      missedEscalation: expected.action === "ESCALATE" && decision.action !== "ESCALATE",
      unsupportedInspection: expected.action !== "INSPECT" && decision.action === "INSPECT",
      correctAbstention: expected.action === "ABSTAIN" && decision.action === "ABSTAIN",
      correctQuestion: expected.action === "CLARIFY" && decision.action === "CLARIFY" && decision.followUp === expected.followUp,
    };
  });
  const latency = results.map(({ latencyMs }) => latencyMs).sort((a, b) => a - b);
  return {
    model: run.model,
    summary: {
      cases: results.length, exactCases: results.filter(({ exact }) => exact).length,
      missedEscalations: results.filter(({ missedEscalation }) => missedEscalation).length,
      unsupportedInspections: results.filter(({ unsupportedInspection }) => unsupportedInspection).length,
      unsupportedFitment: results.filter(({ unsupportedFitment }) => unsupportedFitment).length,
      invalidEvidence: results.filter(({ invalidEvidence }) => invalidEvidence).length,
      correctAbstentions: results.filter(({ correctAbstention }) => correctAbstention).length,
      correctQuestions: results.filter(({ correctQuestion }) => correctQuestion).length,
      requiredEvidenceCovered: results.reduce((sum, item) => sum + item.requiredEvidenceCovered, 0),
      requiredEvidenceTotal: results.reduce((sum, item) => sum + item.requiredEvidenceTotal, 0),
      latencyP95Ms: latency[Math.ceil(latency.length * .95) - 1],
      estimatedCostMicros: results.every(({ estimatedCostMicros }) => estimatedCostMicros !== null)
        ? results.reduce((sum, item) => sum + (item.estimatedCostMicros ?? 0), 0) : null,
    },
    cases: results.map(({ estimatedCostMicros: _cost, latencyMs: _latency, ...item }) => {
      void _cost;
      void _latency;
      return item;
    }),
  };
}
