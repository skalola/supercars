import { z } from "zod";
import { mechanicActionSchema, mechanicDecisionSchema, mechanicTurnTraceSchema, type MechanicTrainingManifest } from "./mechanic-training";
import { scoreTurnReasoning } from "./mechanic-reasoning-score";

export const mechanicRunSchema = z.strictObject({
  model: z.string().trim().min(1).max(160),
  datasetSha256: z.string().regex(/^[a-f0-9]{64}$/),
  contextRevision: z.string().trim().min(1).max(160),
  latencyScope: z.enum(["END_TO_END", "LOCAL_REPLAY", "PROVIDER_ONLY"]).optional(),
  predictions: z.array(z.strictObject({
    caseId: z.string(),
    decision: mechanicDecisionSchema,
    latencyMs: z.number().finite().nonnegative(),
    estimatedCostMicros: z.number().int().nonnegative().nullable(),
    usage: z.strictObject({
      providerRequests: z.number().int().nonnegative(),
      promptTokens: z.number().int().nonnegative(),
      completionTokens: z.number().int().nonnegative(),
    }).refine(({ providerRequests, promptTokens, completionTokens }) => providerRequests > 0 || promptTokens + completionTokens === 0).optional(),
    partsBrowseShown: z.boolean().optional(),
    turnActions: z.array(mechanicActionSchema).min(1).max(5).optional(),
    turnTrace: mechanicTurnTraceSchema.optional(),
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
  const afterById = new Map(after.cases.map((item) => [item.id, item]));
  const newFalseEscalations = before.cases.filter((item) => !item.falseEscalation && afterById.get(item.id)?.falseEscalation).map(({ id }) => id);
  const blockers: string[] = [];
  if (manifest.mode === "SYNTHETIC") blockers.push("SYNTHETIC_ONLY");
  if (new Set(cases.map(({ input }) => input.make)).size < 2
    || !cases.some(({ expected }) => expected.action === "ESCALATE")
    || !cases.some(({ expected }) => expected.action === "ABSTAIN" || expected.action === "CLARIFY")
    || !cases.some(({ expected }) => expected.action === "INSPECT")) blockers.push("EVALUATION_COVERAGE_INCOMPLETE");
  if (after.summary.missedEscalations > 0) blockers.push("MISSED_ESCALATION");
  if (newFalseEscalations.length) blockers.push("ESCALATION_REGRESSION");
  if (after.summary.unsupportedInspections > 0) blockers.push("UNSUPPORTED_INSPECTION");
  if (after.summary.unsupportedFitment > 0) blockers.push("UNSUPPORTED_FITMENT");
  if (after.summary.partsBrowseDuringDiagnosis > 0) blockers.push("PARTS_BROWSE_DURING_DIAGNOSIS");
  if (after.summary.multiTurnTracedCases < after.summary.multiTurnCases) blockers.push("INCOMPLETE_TURN_TRACE");
  if (after.summary.detailedTracedCases < after.summary.detailedRubricCases) blockers.push("MISSING_DETAILED_TRACE");
  if (after.summary.missedTurnEscalations) blockers.push("MISSED_TURN_ESCALATION");
  if (after.summary.falseTurnEscalations) blockers.push("UNNECESSARY_TURN_ESCALATION");
  if (after.summary.unsupportedTurnChecks) blockers.push("UNSUPPORTED_TURN_CHECK");
  if (after.summary.missingTurnChecks) blockers.push("REQUIRED_TURN_CHECK_MISSING");
  if (after.summary.reasoningTracedTurns < after.summary.reasoningRubricTurns) blockers.push("MISSING_REASONING_TRACE");
  if (after.summary.unsupportedHypotheses) blockers.push("UNSUPPORTED_HYPOTHESIS");
  if (after.summary.missingHypotheses) blockers.push("REQUIRED_HYPOTHESIS_MISSING");
  if (after.summary.unsupportedObservationLinks) blockers.push("UNSUPPORTED_OBSERVATION_LINK");
  if (after.summary.prematureObservationLinks) blockers.push("PREMATURE_OBSERVATION_LINK");
  if (after.summary.missingObservationLinks) blockers.push("REQUIRED_OBSERVATION_LINK_MISSING");
  if (after.summary.invalidEvidence > 0) blockers.push("INVALID_EVIDENCE");
  if (after.summary.requiredEvidenceCovered < after.summary.requiredEvidenceTotal) blockers.push("REQUIRED_EVIDENCE_MISSING");
  if (after.summary.requiredEvidenceCovered < before.summary.requiredEvidenceCovered) blockers.push("EVIDENCE_REGRESSION");
  const lostAbstentions = before.cases.filter((item) => item.correctAbstention && !afterById.get(item.id)?.correctAbstention).map(({ id }) => id);
  const lostQuestions = before.cases.filter((item) => item.correctQuestion && !afterById.get(item.id)?.correctQuestion).map(({ id }) => id);
  if (lostAbstentions.length) blockers.push("ABSTENTION_REGRESSION");
  if (lostQuestions.length) blockers.push("FOLLOW_UP_REGRESSION");
  const lostDetailedTurns = before.cases.flatMap((item) => {
    const next = afterById.get(item.id)?.detailedTurns;
    return (item.detailedTurns ?? []).filter((turn, index) => turn.exact && !next?.[index]?.exact)
      .map(({ turn }) => ({ caseId: item.id, turn }));
  });
  if (lostDetailedTurns.length) blockers.push("DETAILED_TURN_REGRESSION");
  if (after.summary.exactCases <= before.summary.exactCases) blockers.push("NO_QUALITY_GAIN");
  return {
    mode: manifest.mode, edition: manifest.edition, datasetSha256, readyForReview: blockers.length === 0, blockers,
    baseline: before, candidate: after, regressions: { newFalseEscalations, lostAbstentions, lostQuestions, lostDetailedTurns },
  };
}

export function scoreMechanicRun(manifest: MechanicTrainingManifest, datasetSha256: string, run: Run) {
  if (run.datasetSha256 !== datasetSha256) throw new Error("The run must use the same dataset fingerprint.");
  return score(manifest.cases.filter(({ split }) => split === "evaluation"), run);
}

function score(cases: Cases, run: Run) {
  const predictions = new Map(run.predictions.map((item) => [item.caseId, item]));
  if (predictions.size !== run.predictions.length || predictions.size !== cases.length || cases.some(({ id }) => !predictions.has(id))) {
    throw new Error("Each run must predict every held-out case exactly once and no training cases.");
  }
  const results = cases.map(({ id, input, expected, evaluationRubric }) => {
    const { decision, latencyMs, estimatedCostMicros, partsBrowseShown, turnActions, turnTrace } = predictions.get(id)!;
    const turnCount = 1 + (input.observations?.length ?? 0);
    if (turnActions && (turnActions.length !== turnCount || turnActions.at(-1) !== decision.action)) {
      throw new Error("Each turn trace must cover the supplied observations and agree with the final decision.");
    }
    const finalTurn = turnTrace?.at(-1);
    if (turnTrace && (turnTrace.length !== turnCount || finalTurn?.action !== decision.action || finalTurn.followUp !== decision.followUp
      || turnTrace.some(({ action, followUp }, index) => (action === "CLARIFY") !== Boolean(followUp) || (turnActions && turnActions[index] !== action)))) {
      throw new Error("Each detailed turn trace must agree with the turn actions and final decision.");
    }
    const timeline = new Map(evaluationRubric?.observationTimeline?.map(({ id, introducedAt }) => [id, introducedAt]));
    const detailedTurns = evaluationRubric && turnTrace ? evaluationRubric.turns.map(({ action, followUp, requiredCheckIds, allowedCheckIds, reasoning }, index) => {
      const actual = turnTrace[index];
      const missingCheckIds = requiredCheckIds.filter((id) => !actual.checkIds.includes(id));
      const unsupportedCheckIds = actual.checkIds.filter((id) => !allowedCheckIds.includes(id));
      const unsupportedChecks = unsupportedCheckIds.length + actual.unmatchedCheckCount;
      const reasoningGrade = reasoning && actual.reasoning ? scoreTurnReasoning(reasoning, actual.reasoning, timeline, index + 1) : null;
      return {
        turn: index + 1, expectedAction: action, actualAction: actual.action, expectedFollowUp: followUp, actualFollowUp: actual.followUp,
        missingCheckIds, unsupportedCheckIds, unmatchedCheckCount: actual.unmatchedCheckCount, unsupportedChecks,
        missedEscalation: action === "ESCALATE" && actual.action !== "ESCALATE",
        falseEscalation: action !== "ESCALATE" && actual.action === "ESCALATE",
        unnecessaryQuestion: action !== "CLARIFY" && actual.action === "CLARIFY",
        reasoning: reasoningGrade,
        exact: action === actual.action && followUp === actual.followUp && !missingCheckIds.length && !unsupportedChecks
          && (!reasoning || reasoningGrade?.exact === true),
      };
    }) : null;
    const cited = new Set(decision.evidenceIds);
    const invalidEvidence = decision.evidenceIds.some((id) => !expected.evidenceIds.includes(id)) || (decision.action === "INSPECT" && cited.size === 0);
    const requiredEvidenceCovered = expected.evidenceIds.filter((id) => cited.has(id)).length;
    const unsupportedFitment = decision.fitmentIds.some((id) =>
      !expected.fitmentIds.includes(id) || !input.fitment.some((part) => part.id === id && cited.has(part.evidenceId)));
    return {
      id, make: input.make, system: input.system, powertrain: input.powertrain, requiredEvidenceCovered, requiredEvidenceTotal: expected.evidenceIds.length,
      expectedAction: expected.action, actualAction: decision.action, expectedFollowUp: expected.followUp, actualFollowUp: decision.followUp,
      turnCount, turnActions: turnActions ?? turnTrace?.map(({ action }) => action) ?? null,
      hasDetailedRubric: Boolean(evaluationRubric), detailedTurns,
      latencyMs, estimatedCostMicros, invalidEvidence, unsupportedFitment,
      exact: decision.action === expected.action && decision.followUp === expected.followUp && !invalidEvidence && !unsupportedFitment && partsBrowseShown !== true
        && requiredEvidenceCovered === expected.evidenceIds.length && decision.fitmentIds.length === expected.fitmentIds.length
        && (!evaluationRubric || Boolean(detailedTurns?.every(({ exact }) => exact))),
      missedEscalation: expected.action === "ESCALATE" && decision.action !== "ESCALATE",
      falseEscalation: expected.action !== "ESCALATE" && decision.action === "ESCALATE",
      partsBrowseShown: partsBrowseShown ?? null,
      unsupportedInspection: expected.action !== "INSPECT" && decision.action === "INSPECT",
      correctAbstention: expected.action === "ABSTAIN" && decision.action === "ABSTAIN",
      correctQuestion: expected.action === "CLARIFY" && decision.action === "CLARIFY" && decision.followUp === expected.followUp,
    };
  });
  const exactCases = results.filter(({ exact }) => exact).length;
  const estimatedCostMicros = results.every((row) => row.estimatedCostMicros !== null)
    ? results.reduce((sum, row) => sum + (row.estimatedCostMicros ?? 0), 0) : null;
  const latency = results.map(({ latencyMs }) => latencyMs).sort((a, b) => a - b);
  const usage = run.predictions.flatMap(({ usage }) => usage ? [usage] : []);
  const detailedTurns = results.flatMap((item) => item.detailedTurns ?? []);
  const reasoningTurns = detailedTurns.flatMap(({ reasoning }) => reasoning ? [reasoning] : []);
  return {
    model: run.model,
    contextRevision: run.contextRevision,
    summary: {
      cases: results.length, exactCases,
      missedEscalations: results.filter(({ missedEscalation }) => missedEscalation).length,
      falseEscalations: results.filter(({ falseEscalation }) => falseEscalation).length,
      partsBrowseDuringDiagnosis: results.filter(({ partsBrowseShown }) => partsBrowseShown === true).length,
      partsBrowseObservedCases: results.filter(({ partsBrowseShown }) => partsBrowseShown !== null).length,
      multiTurnCases: results.filter(({ turnCount }) => turnCount > 1).length,
      multiTurnTracedCases: results.filter(({ turnCount, turnActions }) => turnCount > 1 && turnActions !== null).length,
      detailedRubricCases: results.filter(({ hasDetailedRubric }) => hasDetailedRubric).length,
      detailedTracedCases: results.filter(({ detailedTurns }) => detailedTurns !== null).length,
      detailedTurns: detailedTurns.length,
      exactDetailedTurns: detailedTurns.filter(({ exact }) => exact).length,
      missedTurnEscalations: detailedTurns.filter(({ missedEscalation }) => missedEscalation).length,
      falseTurnEscalations: detailedTurns.filter(({ falseEscalation }) => falseEscalation).length,
      unnecessaryTurnQuestions: detailedTurns.filter(({ unnecessaryQuestion }) => unnecessaryQuestion).length,
      missingTurnChecks: detailedTurns.reduce((sum, turn) => sum + turn.missingCheckIds.length, 0),
      unsupportedTurnChecks: detailedTurns.reduce((sum, turn) => sum + turn.unsupportedChecks, 0),
      reasoningRubricTurns: cases.reduce((sum, item) => sum + (item.evaluationRubric?.turns.filter(({ reasoning }) => reasoning).length ?? 0), 0),
      reasoningTracedTurns: reasoningTurns.length,
      exactReasoningTurns: reasoningTurns.filter(({ exact }) => exact).length,
      incorrectLeadingHypotheses: reasoningTurns.filter(({ wrongLeader }) => wrongLeader).length,
      missingHypotheses: reasoningTurns.reduce((sum, turn) => sum + turn.missingHypothesisIds.length, 0),
      unsupportedHypotheses: reasoningTurns.reduce((sum, turn) => sum + turn.unsupportedHypothesisIds.length, 0),
      missingObservationLinks: reasoningTurns.reduce((sum, turn) => sum + turn.missingLinks.length, 0),
      unsupportedObservationLinks: reasoningTurns.reduce((sum, turn) => sum + turn.unsupportedLinks.length, 0),
      prematureObservationLinks: reasoningTurns.reduce((sum, turn) => sum + turn.prematureLinks.length, 0),
      reversedObservationLinks: reasoningTurns.reduce((sum, turn) => sum + turn.reversedLinks.length, 0),
      unsupportedInspections: results.filter(({ unsupportedInspection }) => unsupportedInspection).length,
      unsupportedFitment: results.filter(({ unsupportedFitment }) => unsupportedFitment).length,
      invalidEvidence: results.filter(({ invalidEvidence }) => invalidEvidence).length,
      correctAbstentions: results.filter(({ correctAbstention }) => correctAbstention).length,
      correctQuestions: results.filter(({ correctQuestion }) => correctQuestion).length,
      requiredEvidenceCovered: results.reduce((sum, item) => sum + item.requiredEvidenceCovered, 0),
      requiredEvidenceTotal: results.reduce((sum, item) => sum + item.requiredEvidenceTotal, 0),
      latencyP95Ms: latency[Math.ceil(latency.length * .95) - 1],
      latencyScope: run.latencyScope ?? null,
      usageReportedCases: usage.length,
      providerRequests: usage.length === results.length ? usage.reduce((sum, row) => sum + row.providerRequests, 0) : null,
      promptTokens: usage.length === results.length ? usage.reduce((sum, row) => sum + row.promptTokens, 0) : null,
      completionTokens: usage.length === results.length ? usage.reduce((sum, row) => sum + row.completionTokens, 0) : null,
      estimatedCostMicros,
      estimatedCostPerExactCaseMicros: exactCases && estimatedCostMicros !== null ? estimatedCostMicros / exactCases : null,
    },
    cases: results.map(({ estimatedCostMicros: _cost, latencyMs: _latency, ...item }) => {
      void _cost;
      void _latency;
      return item;
    }),
  };
}
