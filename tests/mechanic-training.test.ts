import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { compareMechanicRuns, mechanicRunSchema } from "@/modules/benchmarking/domain/mechanic-training-comparison";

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
