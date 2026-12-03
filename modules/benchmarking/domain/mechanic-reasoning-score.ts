import { mechanicObservationLinkKey, type MechanicReasoningRubric, type MechanicReasoningTrace } from "./mechanic-training";

export function scoreTurnReasoning(
  rubric: MechanicReasoningRubric,
  trace: MechanicReasoningTrace,
  observationTimeline: ReadonlyMap<string, number>,
  turn: number,
) {
  const actualLinks = new Set(trace.observationLinks.map(mechanicObservationLinkKey));
  const allowedLinks = new Map(rubric.allowedLinks.map((link) => [`${link.hypothesisId}/${link.observationId}`, link.direction]));
  const missingHypothesisIds = rubric.requiredHypothesisIds.filter((id) => !trace.hypothesisIds.includes(id));
  const unsupportedHypothesisIds = trace.hypothesisIds.filter((id) => !rubric.allowedHypothesisIds.includes(id));
  const missingLinks = rubric.requiredLinks.filter((link) => !actualLinks.has(mechanicObservationLinkKey(link)));
  const unsupportedLinks = trace.observationLinks.filter(({ hypothesisId, observationId, direction }) => allowedLinks.get(`${hypothesisId}/${observationId}`) !== direction);
  const prematureLinks = trace.observationLinks.filter(({ observationId }) => (observationTimeline.get(observationId) ?? 0) > turn);
  const reversedLinks = unsupportedLinks.filter(({ hypothesisId, observationId }) => allowedLinks.has(`${hypothesisId}/${observationId}`));
  const wrongLeader = Boolean(rubric.leadingHypothesisId && trace.hypothesisIds[0] !== rubric.leadingHypothesisId);
  return {
    expectedLeader: rubric.leadingHypothesisId ?? null,
    actualLeader: trace.hypothesisIds[0] ?? null,
    missingHypothesisIds, unsupportedHypothesisIds, missingLinks, unsupportedLinks, prematureLinks, reversedLinks, wrongLeader,
    exact: !missingHypothesisIds.length && !unsupportedHypothesisIds.length && !missingLinks.length
      && !unsupportedLinks.length && !prematureLinks.length && !wrongLeader,
  };
}
