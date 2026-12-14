import type { InvestigationState } from "./investigation-state";
import { compareInterventionConditions } from "./intervention-result";
import { locatedWorkshopReport } from "./workshop-report";

type Scope = {
  component: string;
  channel: string;
  conditions: Readonly<Record<string, string>>;
};

export type DiagnosticReviewObservation = Scope & {
  id: string;
  event: string;
  outcome: string;
  provenance: "REPORTED" | "VERIFIED_TEST";
  source: {ordinal: number; start: number; end: number; quote: string};
  supersedes?: string;
};

export type DiagnosticHypothesisStatus = "SUPPORTED" | "CONTRADICTED" | "MIXED" | "UNTESTED";

export type DiagnosticReviewHypothesis = {
  id: string;
  predictions: readonly {checkId: string; outcome: string}[];
};

export type DiagnosticReviewCheck = Scope & {
  id: string;
  prompt: string;
  prerequisites?: readonly {checkId: string; outcome: string}[];
};

export type DiagnosticEvidenceReviewInput = {
  state: Pick<InvestigationState, "safety" | "reports">;
  hypotheses: readonly DiagnosticReviewHypothesis[];
  observations: readonly DiagnosticReviewObservation[];
  checks: readonly DiagnosticReviewCheck[];
};

const nonempty = (value: string) => typeof value === "string" && value.trim().length > 0;
function comparable(expected: Scope, observed: Scope) {
  return expected.component === observed.component && expected.channel === observed.channel &&
    compareInterventionConditions({baseline: expected.conditions, retest: observed.conditions}) === "comparable";
}
function validScope(scope: Scope) {
  return nonempty(scope.component) && nonempty(scope.channel) &&
    Object.entries(scope.conditions).length > 0 && Object.entries(scope.conditions).every(([key,value]) => nonempty(key) && nonempty(value));
}
function eventKey(observation: DiagnosticReviewObservation) {
  const {component, channel, conditions, event} = observation;
  return JSON.stringify([component, channel, event, Object.entries(conditions).sort(([a],[b]) => a.localeCompare(b))]);
}
function indexById<T extends {id: string}>(items: readonly T[]) {
  const index = new Map(items.map(item => [item.id, item]));
  return index.size === items.length && items.every(item => nonempty(item.id)) ? index : undefined;
}

/** Predictions nominate comparisons. The caller supplies trusted provenance for verified tests. */
export function reviewDiagnosticEvidence({state, hypotheses, observations, checks}: DiagnosticEvidenceReviewInput) {
  if (state.safety === "IMMEDIATE") return {status: "SAFETY_FIRST" as const};
  const hypothesisIndex = indexById(hypotheses);
  const observationIndex = indexById(observations);
  const checkIndex = indexById(checks);
  const reports = new Map(state.reports.map(report => [report.ordinal, report]));
  if (!hypothesisIndex || !observationIndex || !checkIndex || reports.size !== state.reports.length ||
      !hypotheses.length || hypotheses.length > 12 || observations.length > 64 || checks.length > 24 ||
      checks.some(check => !validScope(check) || !nonempty(check.prompt) ||
        check.prerequisites?.some(requirement => requirement.checkId === check.id ||
          !checkIndex.has(requirement.checkId) || !nonempty(requirement.outcome))) ||
      hypotheses.some(hypothesis => hypothesis.predictions.length > checks.length ||
        new Set(hypothesis.predictions.map(item => item.checkId)).size !== hypothesis.predictions.length ||
        hypothesis.predictions.some(item => !checkIndex.has(item.checkId) || !nonempty(item.outcome)))) {
    return {status: "INVALID_INPUT" as const};
  }

  const observationSpans = new Map(state.reports.map(report => [report.ordinal,
    locatedWorkshopReport(report.text).filter(span => span.role === "observation")]));
  const rejected: {id: string; reason: string}[] = [];
  const admitted = new Map<string, DiagnosticReviewObservation>();
  for (const observation of observations) {
    const {ordinal, start, end, quote} = observation.source;
    const report = reports.get(ordinal);
    if (!report || !validScope(observation) || !nonempty(observation.event) || !nonempty(observation.outcome) ||
        !["REPORTED", "VERIFIED_TEST"].includes(observation.provenance) || !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) || start < 0 || end <= start || end > report.text.length ||
        !nonempty(quote) || report.text.slice(start, end) !== quote ||
        !observationSpans.get(ordinal)?.some(span => start >= span.start && end <= span.end)) {
      rejected.push({id: observation.id, reason: "UNBOUND_OBSERVATION"});
      continue;
    }
    admitted.set(observation.id, observation);
  }

  const superseded = new Set<string>();
  for (const observation of [...admitted.values()].sort((a,b) => a.source.ordinal - b.source.ordinal)) {
    if (observation.supersedes === undefined) continue;
    const prior = admitted.get(observation.supersedes);
    if (!prior || prior.source.ordinal >= observation.source.ordinal ||
        reports.get(observation.source.ordinal)?.measurementRevision?.mode !== "CORRECTION" ||
        eventKey(prior) !== eventKey(observation) ||
        prior.provenance === "VERIFIED_TEST" && observation.provenance !== "VERIFIED_TEST") {
      admitted.delete(observation.id);
      rejected.push({id: observation.id, reason: "INAPPLICABLE_CORRECTION"});
      continue;
    }
    superseded.add(prior.id);
  }

  const events = new Map<string, DiagnosticReviewObservation[]>();
  for (const observation of admitted.values()) {
    if (superseded.has(observation.id)) continue;
    const key = eventKey(observation);
    const group = events.get(key) ?? [];
    group.push(observation);
    events.set(key, group);
  }
  const conflicts: {scope: Scope; observationIds: string[]}[] = [];
  const verified: DiagnosticReviewObservation[] = [];
  for (const group of events.values()) {
    if (new Set(group.map(observation => observation.outcome)).size > 1) {
      conflicts.push({scope: group[0], observationIds: group.map(observation => observation.id).sort()});
    } else {
      const observation = group.find(item => item.provenance === "VERIFIED_TEST");
      if (observation) verified.push(observation);
    }
  }

  const applicable = new Map<string, DiagnosticReviewObservation[]>();
  const unresolvedChecks = new Set(checkIndex.keys());
  while (unresolvedChecks.size) {
    const ready = [...unresolvedChecks].filter(id =>
      (checkIndex.get(id)?.prerequisites ?? []).every(requirement => applicable.has(requirement.checkId)));
    if (!ready.length) return {status: "INVALID_INPUT" as const};
    for (const id of ready) {
      const check = checkIndex.get(id)!;
      applicable.set(id, verified.filter(observation => comparable(check, observation) &&
        (check.prerequisites ?? []).every(requirement => {
          const matched = applicable.get(requirement.checkId)!.filter(item => item.event === observation.event);
          return matched.length > 0 && matched.every(item => item.outcome === requirement.outcome);
        })));
      unresolvedChecks.delete(id);
    }
  }

  const candidates = hypotheses.map(hypothesis => {
    const support = new Set<string>(), opposition = new Set<string>();
    for (const prediction of hypothesis.predictions) {
      for (const observation of applicable.get(prediction.checkId) ?? []) {
        (observation.outcome === prediction.outcome ? support : opposition).add(observation.id);
      }
    }
    const status: DiagnosticHypothesisStatus = opposition.size ? support.size ? "MIXED" : "CONTRADICTED" :
      support.size ? "SUPPORTED" : "UNTESTED";
    return {id: hypothesis.id, status, supports: [...support].sort(), contradicts: [...opposition].sort()};
  });
  const activeIds = candidates.filter(candidate => candidate.status !== "CONTRADICTED").map(candidate => candidate.id);
  const active = activeIds.map(id => hypothesisIndex.get(id)!);

  const checkResults = checks.map(check => {
    const contradictions = conflicts.filter(conflict => comparable(check, conflict.scope));
    const observations = applicable.get(check.id) ?? [];
    const variedOutcomes = new Set(observations.map(observation => observation.outcome)).size > 1;
    const unmet = (check.prerequisites ?? []).filter(requirement => {
      const required = checkIndex.get(requirement.checkId)!;
      if (conflicts.some(conflict => comparable(required, conflict.scope))) return true;
      const readings = applicable.get(required.id) ?? [];
      return !readings.length || readings.some(observation => observation.outcome !== requirement.outcome);
    });
    const predictions = active.flatMap(hypothesis => hypothesis.predictions.filter(prediction => prediction.checkId === check.id));
    const separatingPairs = predictions.reduce((count, prediction, index) =>
      count + predictions.slice(index + 1).filter(other => other.outcome !== prediction.outcome).length, 0);
    return {checkId: check.id, prompt: check.prompt, scope: {component: check.component, channel: check.channel, conditions: check.conditions},
      prerequisites: check.prerequisites ?? [],
      contradictions: contradictions.flatMap(conflict => conflict.observationIds).sort(), observations: observations.map(item => item.id).sort(),
      unmet, separatingPairs, coverage: predictions.length, variedOutcomes};
  }).sort((a,b) => b.separatingPairs - a.separatingPairs || b.coverage - a.coverage || a.checkId.localeCompare(b.checkId));

  const conflict = checkResults.find(check => check.contradictions.length && hypotheses.some(hypothesis =>
    hypothesis.predictions.some(prediction => prediction.checkId === check.checkId)));
  const pending = checkResults.filter(check => check.coverage && (check.separatingPairs > 0 || active.length === 1) &&
    !check.contradictions.length && !check.observations.length);
  const ready = pending.find(check => !check.unmet.length);
  const retest = checkResults.find(check => check.variedOutcomes && check.coverage > 0 && !check.unmet.length);
  const nextCheck = conflict ? {mode: "RECONCILE" as const, ...conflict} :
    ready ? {mode: "DISTINGUISH" as const, ...ready} :
    retest ? {mode: "RETEST" as const, ...retest} :
    pending[0] ? {mode: "PREREQUISITES" as const, ...pending[0]} : undefined;

  return {status: conflict ? "CONFLICTING_EVIDENCE" as const :
    active.length ? "REVIEWED" as const : "RECONSIDER" as const,
    candidates, activeIds, conflicts: conflicts.map(conflict => ({observationIds: conflict.observationIds})),
    rejected, superseded: [...superseded].sort(), nextCheck};
}
