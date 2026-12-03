import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { assessMechanicTrainingEdition, projectMechanicModelInput } from "@/modules/benchmarking/domain/mechanic-training-readiness";

const manifest = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/progression.json", "utf8")));
const digest = "c".repeat(64);

test("reports coverage and keeps fixture editions out of a training recommendation", () => {
  const report = assessMechanicTrainingEdition(manifest, digest);
  assert.equal(report.status, "FIXTURE_ONLY");
  assert.equal(report.training.cases, 1);
  assert.equal(report.evaluation.cases, 3);
  assert.equal(report.evaluation.multiTurnCases, 2);
  assert.equal(report.evaluation.actions.ESCALATE, 1);
  assert.equal(report.evaluation.detailedCases, 3);
  assert.ok(report.reviewItems.includes("NO_HELD_OUT_REASONING_RUBRIC"));
  assert.ok(report.reviewItems.includes("SYNTHETIC_ONLY"));
});

test("flags repeated wording across different holdout groups without exposing the narration", () => {
  const input = structuredClone(manifest);
  const source = input.cases[0];
  const later = input.cases.at(-1)!;
  later.input.symptom = "  THERE is a vibration when driving! ";
  const report = assessMechanicTrainingEdition(input, digest);
  assert.deepEqual(report.crossSplitWording, [{ evaluationCaseId: later.id, trainingCaseIds: [source.id] }]);
  assert.ok(report.reviewItems.includes("REVIEW_IDENTICAL_CROSS_SPLIT_WORDING"));
  assert.doesNotMatch(JSON.stringify(report), /vibration when driving/i);
});

test("projects only case-local citation IDs and assertions into model input", () => {
  const { input } = manifest.cases.find(({ id }) => id === "evaluate-vent-temperatures")!;
  const modelInput = projectMechanicModelInput(input);
  assert.deepEqual(modelInput.evidence, input.evidence.map(({ id, assertion }) => ({ id, assertion })));
  assert.deepEqual(modelInput.observations, input.observations);
  assert.doesNotMatch(JSON.stringify(modelInput), /sourceId|sourceUrl|reviewer|expected|evaluationRubric/);
});
