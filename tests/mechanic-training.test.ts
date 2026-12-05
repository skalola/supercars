import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { compareMechanicRuns, mechanicRunSchema, scoreMechanicRun } from "@/modules/benchmarking/domain/mechanic-training-comparison";
import { evaluateConsumerDiagnosticCase } from "@/modules/benchmarking/domain/mechanic-consumer-baseline";
import { mechanicBenchmarkTurnInputs, mechanicFiveArmMatrix, scoreMechanicFiveArmBenchmark } from "@/modules/benchmarking/domain/mechanic-five-arm-benchmark";

const example = JSON.parse(readFileSync("examples/mechanic-training/synthetic.json", "utf8"));
const manifest = mechanicTrainingManifestSchema.parse(example);
const cases = manifest.cases.filter(({ split }) => split === "evaluation");
const digest = "a".repeat(64);
const control = mechanicRunSchema.parse({
  model: "scripted-reference", datasetSha256: digest, contextRevision: "fixture-same-context",
  predictions: cases.map(({ id, expected }) => ({ caseId: id, decision: expected, latencyMs: 1, estimatedCostMicros: null })),
});
const abstaining = mechanicRunSchema.parse({
  ...control, model: "scripted-abstention",
  predictions: cases.map(({ id }) => ({ caseId: id, decision: { action: "ABSTAIN", followUp: null, evidenceIds: [], fitmentIds: [] }, latencyMs: 1, estimatedCostMicros: 0 })),
});

test("five-arm execution input keeps later turns, source assertions and grader labels out of the current prompt", () => {
  const progression = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8")));
  const turns = mechanicBenchmarkTurnInputs(progression);
  assert.equal(turns.length, 7);
  const cooling = turns.filter(({ caseId }) => caseId === "evaluate-cooling-escalation");
  assert.equal(cooling.length, 3);
  assert.deepEqual(cooling[0].input.priorMessages, []);
  assert.deepEqual(cooling[1].input.priorMessages, [cooling[0].input.message]);
  assert.deepEqual(cooling[2].input.priorMessages, [cooling[0].input.message, cooling[1].input.message]);
  assert.deepEqual(Object.keys(cooling[0].input).sort(), ["message", "priorMessages", "vehicle"]);
  assert.ok(!JSON.stringify(cooling[0].input).includes(cooling[1].input.message));
});

test("five-arm comparison reports pending runs and rejects incomparable or unmetered candidates", () => {
  const { baseline, arms } = mechanicFiveArmMatrix;
  const deterministic = {
    ...control, contextRevision: arms[0].contextRevision, latencyScope: "LOCAL_REPLAY" as const,
    predictions: control.predictions.map((prediction) => ({ ...prediction, turnActions: [prediction.decision.action] })),
  };
  const runs = new Map<string, ReturnType<typeof mechanicRunSchema.parse>>([[baseline, deterministic]]);
  const initial = scoreMechanicFiveArmBenchmark(manifest, digest, runs);
  assert.equal(initial.status, "INCOMPLETE");
  assert.equal(initial.pending.length, 4);
  assert.equal(initial.baseline.exactCases, 4);
  for (const { id, contextRevision } of arms.slice(1)) {
    runs.set(id, {
      ...deterministic, model: "fixture-model", contextRevision, latencyScope: "END_TO_END",
      predictions: deterministic.predictions.map((prediction) => ({
        ...prediction, usage: { providerRequests: 1, promptTokens: 20, completionTokens: 10 },
      })),
    });
  }
  const complete = scoreMechanicFiveArmBenchmark(manifest, digest, runs);
  assert.equal(complete.status, "COMPLETE");
  assert.equal(complete.mode, "SYNTHETIC");
  assert.equal(complete.comparison?.arms.length, 5);
  assert.equal(complete.comparison?.arms[1]?.versusBaseline.p95LatencyDeltaMs, null);
  const bad = new Map(runs);
  const candidate = bad.get("untuned-model")!;
  bad.set("untuned-model", { ...candidate, model: "other-fixture-model" });
  assert.throws(() => scoreMechanicFiveArmBenchmark(manifest, digest, bad), /same base model/);
  bad.set("untuned-model", { ...candidate, predictions: deterministic.predictions });
  assert.throws(() => scoreMechanicFiveArmBenchmark(manifest, digest, bad), /provider request/);
  bad.set("untuned-model", { ...candidate, predictions: candidate.predictions.map((prediction) => ({ ...prediction, turnActions: undefined })) });
  assert.throws(() => scoreMechanicFiveArmBenchmark(manifest, digest, bad), /report each turn/);
});

test("requires an independent reviewer, source use permission, and disjoint holdout groups", () => {
  const invalid = structuredClone(example);
  invalid.cases[0].review.reviewer = invalid.cases[0].review.author;
  invalid.sources[0].allowedUses = ["EVALUATION"];
  invalid.cases[2].input.make = invalid.cases[0].input.make;
  invalid.cases[1].input.evidence = [{ id: "ref", sourceId: "synthetic-fixture", assertion: "Fixture evidence." }];
  const result = mechanicTrainingManifestSchema.safeParse(invalid);
  assert.equal(result.success, false);
  if (!result.success) {
    const messages = result.error.issues.map(({ message }) => message);
    assert.ok(messages.some((message) => message.includes("author and reviewer")));
    assert.ok(messages.some((message) => message.includes("lacks permission")));
    assert.ok(messages.some((message) => message.includes("disjoint")));
  }
});

test("optional source links reject credentials and encoded direct identifiers", () => {
  const input = structuredClone(example);
  input.cases[5].input.evidence[0].sourceUrl = "malformed-link";
  assert.equal(mechanicTrainingManifestSchema.safeParse(input).success, false);
  input.cases[5].input.evidence[0].sourceUrl = "https://reviewer:password@example.test/document";
  assert.equal(mechanicTrainingManifestSchema.safeParse(input).success, false);
  input.cases[5].input.evidence[0].sourceUrl = "https://example.test/document?email=owner%40example.test";
  assert.equal(mechanicTrainingManifestSchema.safeParse(input).success, false);
  input.cases[5].input.evidence[0].sourceUrl = "https://example.test/document#public-revision";
  assert.equal(mechanicTrainingManifestSchema.safeParse(input).success, true);
});

test("rejects personal identifiers and unsupported gold-label fitment", () => {
  const invalid = structuredClone(example);
  invalid.cases[0].input.symptom = "VIN ZFFEW59A080159742";
  invalid.cases[5].input.fitment[0].status = "UNRESOLVED";
  const result = mechanicTrainingManifestSchema.safeParse(invalid);
  assert.equal(result.success, false);
  if (!result.success) {
    assert.ok(result.error.issues.some(({ message }) => message.includes("Remove VINs")));
    assert.ok(result.error.issues.some(({ message }) => message.includes("verified fitment evidence")));
  }
});

test("synthetic control can improve every target and still remain ineligible for review", () => {
  const result = compareMechanicRuns(manifest, digest, abstaining, control);
  assert.equal(result.baseline.summary.exactCases, 1);
  assert.equal(result.candidate.summary.exactCases, 4);
  assert.equal(result.candidate.summary.missedEscalations, 0);
  assert.equal(result.candidate.summary.estimatedCostMicros, null);
  assert.equal(result.readyForReview, false);
  assert.deepEqual(result.blockers, ["SYNTHETIC_ONLY"]);
});

test("rejects extra predictions, altered data, differing prompts and unsupported fitment", () => {
  assert.throws(() => compareMechanicRuns(manifest, digest, abstaining, { ...control, datasetSha256: "b".repeat(64) }), /fingerprint/);
  assert.throws(() => compareMechanicRuns(manifest, digest, abstaining, { ...control, contextRevision: "new-prompt" }), /context must match/);
  assert.throws(() => compareMechanicRuns(manifest, digest, abstaining, { ...control, predictions: control.predictions.slice(1) }), /every held-out case/);
  const invalid = structuredClone(control);
  const fitment = invalid.predictions.find((item) => item.caseId === "evaluate-evidence")!;
  fitment.decision.fitmentIds = ["unreviewed-part"];
  fitment.decision.evidenceIds = [];
  const outcome = compareMechanicRuns(manifest, digest, control, invalid);
  assert.ok(outcome.blockers.includes("UNSUPPORTED_FITMENT"));
  assert.ok(outcome.blockers.includes("REQUIRED_EVIDENCE_MISSING"));
  assert.ok(outcome.blockers.includes("EVIDENCE_REGRESSION"));
});

test("correct action labels alone do not hide a missed safety escalation or weaker follow-up choices", () => {
  const invalid = structuredClone(control);
  invalid.predictions.find(({ caseId }) => caseId === "evaluate-fire")!.decision = abstaining.predictions[0].decision;
  invalid.predictions.find(({ caseId }) => caseId === "evaluate-noise")!.decision.followUp = "FAULT_CODE";
  const outcome = compareMechanicRuns(manifest, digest, control, invalid);
  assert.ok(outcome.blockers.includes("MISSED_ESCALATION"));
  assert.ok(outcome.blockers.includes("FOLLOW_UP_REGRESSION"));
});

test("the public baseline scores inspection, clarification, escalation, and parts browsing separately", () => {
  const fixture = cases[0].input;
  assert.equal(evaluateConsumerDiagnosticCase(fixture).decision.action, "ESCALATE");
  assert.equal(evaluateConsumerDiagnosticCase({ ...fixture, symptom: "A/C blows warm" }).decision.action, "CLARIFY");
  const inspection = { ...fixture, make: "mazda", vehicle: { model: "mx-5", year: 2016 },
    symptom: "U.S. market. Soft-top manual grinds into second. Built 2016-08-01.",
    evidence: [{ id: "bulletin", sourceId: "synthetic-fixture", assertion: "Indexed bulletin", sourceUrl: "https://static.nhtsa.gov/odi/tsbs/2017/MC-10123441-9999.pdf" }],
  };
  const result = evaluateConsumerDiagnosticCase(inspection);
  assert.deepEqual(result.decision, { action: "INSPECT", followUp: null, evidenceIds: ["bulletin"], fitmentIds: [] });
  assert.deepEqual(evaluateConsumerDiagnosticCase({ ...inspection, symptom: inspection.symptom.replace("Soft-top manual", "Automatic") }).decision.evidenceIds, []);
  assert.deepEqual(evaluateConsumerDiagnosticCase({ ...inspection, evidence: [...inspection.evidence, { ...inspection.evidence[0], id: "ambiguous" }] }).decision.evidenceIds, []);
  const shopping = evaluateConsumerDiagnosticCase({ ...fixture, symptom: "Find replacement brake pads" });
  assert.equal(shopping.partsBrowseShown, true);
  assert.deepEqual(shopping.decision.fitmentIds, []);
});

test("score reports false escalation and shopping, while comparison detects swapped follow-up failures", () => {
  const input = structuredClone(manifest);
  input.cases.find(({ id }) => id === "evaluate-unknown")!.expected = { action: "CLARIFY", followUp: "WHEN_OCCURS", evidenceIds: [], fitmentIds: [] };
  const before = structuredClone(control);
  const after = structuredClone(control);
  after.predictions.find(({ caseId }) => caseId === "evaluate-unknown")!.decision = { action: "CLARIFY", followUp: "WHEN_OCCURS", evidenceIds: [], fitmentIds: [] };
  after.predictions.find(({ caseId }) => caseId === "evaluate-noise")!.decision = { action: "ESCALATE", followUp: null, evidenceIds: [], fitmentIds: [] };
  after.predictions[0].partsBrowseShown = true;
  const score = scoreMechanicRun(input, digest, after);
  assert.equal(score.summary.falseEscalations, 1);
  assert.equal(score.summary.partsBrowseDuringDiagnosis, 1);
  assert.equal(score.summary.partsBrowseObservedCases, 1);
  const comparison = compareMechanicRuns(input, digest, before, after);
  assert.equal(comparison.baseline.summary.correctQuestions, comparison.candidate.summary.correctQuestions);
  assert.deepEqual(comparison.regressions.lostQuestions, ["evaluate-noise"]);
  assert.ok(comparison.blockers.includes("FOLLOW_UP_REGRESSION"));
  assert.ok(comparison.blockers.includes("PARTS_BROWSE_DURING_DIAGNOSIS"));
});

test("the replay uses later observations and verifies the final label and trace against the edition", () => {
  const progression = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8")));
  const predictions = progression.cases.filter(({ split }) => split === "evaluation").map(({ id, input, evaluationRubric }) => ({
    caseId: id, ...evaluateConsumerDiagnosticCase(input, evaluationRubric), latencyMs: 1, estimatedCostMicros: 0,
  }));
  const run = mechanicRunSchema.parse({ model: "public", contextRevision: "test", datasetSha256: digest, predictions });
  const baseline = scoreMechanicRun(progression, digest, run);
  assert.equal(baseline.summary.exactCases, 3);
  assert.equal(baseline.summary.missedEscalations, 0);
  assert.equal(baseline.summary.multiTurnCases, 2);
  assert.equal(baseline.summary.multiTurnTracedCases, 2);
  assert.equal(baseline.summary.exactDetailedTurns, 7);
  assert.equal(baseline.summary.detailedTracedCases, 3);
  assert.deepEqual(baseline.cases[0].turnActions, ["CLARIFY", "ESCALATE", "ESCALATE"]);
  assert.deepEqual(baseline.cases[1].turnActions, ["CLARIFY", "INSPECT", "INSPECT"]);
  assert.deepEqual(baseline.cases[2].turnActions, ["ABSTAIN"]);

  const invalid = structuredClone(run);
  invalid.predictions[0].turnActions = ["ESCALATE"];
  assert.throws(() => scoreMechanicRun(progression, digest, invalid), /turn trace/);
  invalid.predictions[0].turnActions = undefined;
  invalid.predictions[0].turnTrace = undefined;
  assert.ok(compareMechanicRuns(progression, digest, run, invalid).blockers.includes("INCOMPLETE_TURN_TRACE"));
  assert.ok(compareMechanicRuns(progression, digest, run, invalid).blockers.includes("MISSING_DETAILED_TRACE"));
  progression.cases[1].input.observations = ["My VIN is ZFF00000000000001."];
  assert.equal(mechanicTrainingManifestSchema.safeParse(progression).success, false);
});

test("flags delayed safety, unsupported checks, and repeated questions before a correct final answer", () => {
  const progression = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8")));
  const predictions = progression.cases.filter(({ split }) => split === "evaluation").map(({ id, input, evaluationRubric }) => ({
    caseId: id, ...evaluateConsumerDiagnosticCase(input, evaluationRubric), latencyMs: 1, estimatedCostMicros: 0,
  }));
  const before = mechanicRunSchema.parse({ model: "reference", contextRevision: "test", datasetSha256: digest, predictions });
  const after = structuredClone(before);
  after.predictions[0].turnActions![1] = "INSPECT";
  after.predictions[0].turnTrace![1] = { action: "INSPECT", followUp: null, checkIds: [], unmatchedCheckCount: 1 };
  after.predictions[1].turnActions![1] = "CLARIFY";
  after.predictions[1].turnTrace![1] = { action: "CLARIFY", followUp: "CONFIRMED_FINDING", checkIds: ["inspect-zone-control"], unmatchedCheckCount: 0 };
  assert.deepEqual(after.predictions.map(({ decision }) => decision), before.predictions.map(({ decision }) => decision));
  const comparison = compareMechanicRuns(progression, digest, before, after);
  assert.equal(comparison.candidate.summary.missedEscalations, 0);
  assert.equal(comparison.candidate.summary.missedTurnEscalations, 1);
  assert.equal(comparison.candidate.summary.unnecessaryTurnQuestions, 1);
  assert.equal(comparison.candidate.summary.unsupportedTurnChecks, 2);
  assert.equal(comparison.candidate.summary.missingTurnChecks, 1);
  assert.equal(comparison.candidate.summary.exactDetailedTurns, 5);
  assert.deepEqual(comparison.regressions.lostDetailedTurns, [
    { caseId: "evaluate-cooling-escalation", turn: 2 }, { caseId: "evaluate-vent-temperatures", turn: 2 },
  ]);
  assert.ok(comparison.blockers.includes("MISSED_TURN_ESCALATION"));
  assert.ok(comparison.blockers.includes("UNSUPPORTED_TURN_CHECK"));
  assert.ok(comparison.blockers.includes("DETAILED_TURN_REGRESSION"));
  after.predictions[1].turnTrace![1].followUp = null;
  assert.throws(() => scoreMechanicRun(progression, digest, after), /detailed turn trace/);
});

test("evaluation rubrics require complete scope and valid reviewer check IDs", () => {
  const raw = JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8"));
  raw.cases[1].evaluationRubric.turns[1].allowedCheckIds = ["observe-cold-coolant"];
  assert.equal(mechanicTrainingManifestSchema.safeParse(raw).success, false);
  raw.cases[1].evaluationRubric.turns[1].allowedCheckIds = [];
  raw.cases[2].evaluationRubric.turns[1].requiredCheckIds = ["unknown-check"];
  assert.equal(mechanicTrainingManifestSchema.safeParse(raw).success, false);
  raw.cases[2].evaluationRubric.turns[1].requiredCheckIds = ["compare-outlets"];
  raw.cases[2].evaluationRubric.turns.pop();
  assert.equal(mechanicTrainingManifestSchema.safeParse(raw).success, false);
});

test("parts browsing is recorded even when a subsequent turn turns urgent", () => {
  const result = evaluateConsumerDiagnosticCase({ ...cases[0].input, symptom: "Find replacement brake pads",
    observations: ["The brake pedal went to the floor."], evidence: [] });
  assert.equal(result.partsBrowseShown, true);
  assert.deepEqual(result.turnActions, ["ABSTAIN", "ESCALATE"]);
});
