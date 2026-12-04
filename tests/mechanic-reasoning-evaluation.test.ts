import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { evaluateConsumerDiagnosticCase } from "@/modules/benchmarking/domain/mechanic-consumer-baseline";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { compareMechanicRuns, mechanicRunSchema, scoreMechanicRun } from "@/modules/benchmarking/domain/mechanic-training-comparison";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";

const raw = JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8"));
const digest = "b".repeat(64);
const caseId = "evaluate-vent-temperatures";
const hypothesisId = "zone-temperature-control-fault";
const observationId = "zone-command-test-fails";
const link = { hypothesisId, observationId, direction: "SUPPORTS" } as const;
const emptyReasoning = { requiredHypothesisIds: [], allowedHypothesisIds: [], requiredLinks: [], allowedLinks: [] };
const hvac = raw.cases.find((item: { id: string }) => item.id === caseId);
hvac.input.observations[1] = "Only the passenger side is warm, with the vents set alike. The shop saw that the passenger temperature door did not follow the command.";
hvac.evaluationRubric.observationTimeline = [{ id: observationId, introducedAt: 3 }];
hvac.evaluationRubric.turns[1].reasoning = emptyReasoning;
hvac.evaluationRubric.turns[2].reasoning = {
  requiredHypothesisIds: [hypothesisId], allowedHypothesisIds: [hypothesisId], leadingHypothesisId: hypothesisId,
  requiredLinks: [link], allowedLinks: [link],
};
const manifest = mechanicTrainingManifestSchema.parse(raw);
const baseline = mechanicRunSchema.parse({
  model: "deterministic-consumer", contextRevision: "synthetic-controlled-comparison", datasetSha256: digest,
  predictions: manifest.cases.filter(({ split }) => split === "evaluation").map(({ id, input, evaluationRubric }) => ({
    caseId: id, ...evaluateConsumerDiagnosticCase(input, evaluationRubric), latencyMs: 1, estimatedCostMicros: 0,
  })),
});

function withRankerTrace() {
  const run = structuredClone(baseline);
  run.model = "deterministic-consumer-with-structured-ranker";
  const prediction = run.predictions.find((item) => item.caseId === caseId)!;
  const input = { familyId: "unequal-vent-temperature", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const early = rankDiagnosticHypotheses({ ...input, findings: [] });
  assert.equal(early.status, "INSUFFICIENT_EVIDENCE");
  prediction.turnTrace![1].reasoning = { hypothesisIds: [], observationLinks: [] };
  const later = rankDiagnosticHypotheses({ ...input, findings: [{ id: observationId, provenance: "REPORTED",
    testConditions: ["physical-temperature-door-response-observed", "matched-vent-temperature-split-reproduced",
      "applicable-zone-command-test-completed", "temperature-door-command-mismatch-confirmed"] }] });
  assert.equal(later.status, "RANKED");
  const evidenced = later.candidates.filter(({ evidence }) => evidence.length);
  prediction.turnTrace![2].reasoning = {
    hypothesisIds: evidenced.map(({ id }) => id),
    observationLinks: evidenced.flatMap(({ id, evidence }) => evidence.map(({ id: observationId, direction }) => ({
      hypothesisId: id, observationId, direction: direction === "supports" ? "SUPPORTS" : "CONTRADICTS",
    }))),
  };
  return mechanicRunSchema.parse(run);
}

test("grades a structured ranking trace while keeping the public baseline uninstrumented", () => {
  const comparison = compareMechanicRuns(manifest, digest, baseline, withRankerTrace());
  assert.equal(comparison.baseline.summary.reasoningRubricTurns, 2);
  assert.equal(comparison.baseline.summary.reasoningTracedTurns, 0);
  assert.equal(comparison.candidate.summary.reasoningTracedTurns, 2);
  assert.equal(comparison.candidate.summary.exactReasoningTurns, 2);
  assert.equal(comparison.candidate.summary.exactCases, 3);
  assert.deepEqual(comparison.blockers, ["SYNTHETIC_ONLY"]);
  assert.ok(compareMechanicRuns(manifest, digest, baseline, baseline).blockers.includes("MISSING_REASONING_TRACE"));
});

test("flags future evidence, reversed evidence, and an invented leading hypothesis", () => {
  const reference = withRankerTrace();
  const invalid = structuredClone(reference);
  const prediction = invalid.predictions.find((item) => item.caseId === caseId)!;
  prediction.turnTrace![1].reasoning = { hypothesisIds: [hypothesisId], observationLinks: [link] };
  prediction.turnTrace![2].reasoning = { hypothesisIds: ["invented-cause", hypothesisId], observationLinks: [{ ...link, direction: "CONTRADICTS" }] };
  assert.deepEqual(invalid.predictions.map(({ decision }) => decision), reference.predictions.map(({ decision }) => decision));
  const score = scoreMechanicRun(manifest, digest, invalid);
  assert.equal(score.summary.exactReasoningTurns, 0);
  assert.equal(score.summary.prematureObservationLinks, 1);
  assert.equal(score.summary.reversedObservationLinks, 1);
  assert.equal(score.summary.incorrectLeadingHypotheses, 1);
  assert.equal(score.summary.unsupportedHypotheses, 2);
  assert.equal(score.summary.missingObservationLinks, 1);
  const comparison = compareMechanicRuns(manifest, digest, reference, invalid);
  assert.ok(comparison.blockers.includes("PREMATURE_OBSERVATION_LINK"));
  assert.ok(comparison.blockers.includes("UNSUPPORTED_HYPOTHESIS"));
  assert.ok(comparison.blockers.includes("DETAILED_TURN_REGRESSION"));
});

test("validates that reviewers only require already-available evidence and that traces link listed hypotheses", () => {
  const invalid = structuredClone(raw);
  const caseInput = invalid.cases.find((item: { id: string }) => item.id === caseId);
  caseInput.evaluationRubric.turns[1].reasoning = hvac.evaluationRubric.turns[2].reasoning;
  assert.equal(mechanicTrainingManifestSchema.safeParse(invalid).success, false);
  const unlisted = withRankerTrace();
  unlisted.predictions.find((item) => item.caseId === caseId)!.turnTrace![2].reasoning!.hypothesisIds = [];
  assert.equal(mechanicRunSchema.safeParse(unlisted).success, false);
});
