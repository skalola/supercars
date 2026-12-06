import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { compareMechanicMatrix, mechanicMatrixSchema } from "@/modules/benchmarking/domain/mechanic-comparison-matrix";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { mechanicRunSchema } from "@/modules/benchmarking/domain/mechanic-training-comparison";

const manifest = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/synthetic.json", "utf8")));
const fingerprint = "c".repeat(64);
const profile = { profile: "consumer-v1", prompt: "prompt-v1", retrieval: "none", tools: "none", ranking: "off" };
const matrix = mechanicMatrixSchema.parse({ name: "Synthetic comparison", baseline: "consumer", allowedChanges: ["retrieval"], arms: [
  { id: "consumer", runFile: "consumer.json", contextRevision: "control", context: profile },
  { id: "candidate", runFile: "candidate.json", contextRevision: "candidate-retrieval", context: { ...profile, retrieval: "scoped-v1" } },
] });
const usage = { providerRequests: 1, promptTokens: 200, completionTokens: 50 };
const control = mechanicRunSchema.parse({ model: "deterministic-fixture", datasetSha256: fingerprint, contextRevision: "control",
  latencyScope: "LOCAL_REPLAY", predictions: manifest.cases.filter(({ split }) => split === "evaluation").map(({ id, expected }) => ({
    caseId: id, decision: expected, latencyMs: 1, estimatedCostMicros: 0, usage: { providerRequests: 0, promptTokens: 0, completionTokens: 0 },
  })) });
const candidate = mechanicRunSchema.parse({ ...control, model: "scripted-model", contextRevision: "candidate-retrieval", latencyScope: "PROVIDER_ONLY",
  predictions: control.predictions.map((entry, index) => ({ ...entry, latencyMs: 12, estimatedCostMicros: index === 0 ? null : 50,
    usage: index === 0 ? undefined : usage, ...(entry.caseId === "evaluate-fire" ? {
      decision: { action: "ABSTAIN", followUp: null, evidenceIds: [], fitmentIds: [] },
    } : {}),
  })) });

test("compares case-level regressions and exposes incomplete telemetry", () => {
  const result = compareMechanicMatrix(manifest, fingerprint, matrix, new Map([["consumer", control], ["candidate", candidate]]));
  assert.equal(result.purpose, "EXPERIMENT");
  const [baseline, trial] = result.arms;
  assert.deepEqual(trial.changes, ["retrieval"]);
  assert.equal(baseline.summary.providerRequests, 0);
  assert.equal(trial.summary.usageReportedCases, 3);
  assert.equal(trial.summary.providerRequests, null);
  assert.equal(trial.summary.estimatedCostMicros, null);
  assert.equal(trial.summary.estimatedCostPerExactCaseMicros, null);
  assert.equal(baseline.summary.estimatedCostPerExactCaseMicros, 0);
  assert.equal(trial.versusBaseline.estimatedCostDeltaMicros, null);
  assert.equal(trial.versusBaseline.p95LatencyDeltaMs, null);
  assert.equal(trial.versusBaseline.missedEscalationDelta, 1);
  assert.deepEqual(trial.versusBaseline.lostCases, ["evaluate-fire"]);
});

test("rejects changed case fingerprints, hidden context changes, and incorrect linked runs", () => {
  const runs = new Map([["consumer", control], ["candidate", candidate]]);
  assert.throws(() => compareMechanicMatrix(manifest, "d".repeat(64), matrix, runs), /fingerprint/);
  assert.throws(() => compareMechanicMatrix(manifest, fingerprint, { ...matrix, allowedChanges: [] }, runs), /Undeclared/);
  assert.throws(() => compareMechanicMatrix(manifest, fingerprint, matrix,
    new Map([["consumer", control], ["candidate", { ...candidate, contextRevision: "wrong" }]])), /context revision/);
});

test("reports aligned latency, known usage, and known cost deltas", () => {
  const measured = { ...candidate, latencyScope: "LOCAL_REPLAY" as const,
    predictions: candidate.predictions.map((entry) => ({ ...entry, estimatedCostMicros: 50, usage })) };
  const trial = compareMechanicMatrix(manifest, fingerprint, matrix, new Map([["consumer", control], ["candidate", measured]])).arms[1];
  assert.equal(trial.versusBaseline.p95LatencyDeltaMs, 11);
  assert.equal(trial.versusBaseline.estimatedCostDeltaMicros, 200);
  assert.equal(trial.summary.estimatedCostPerExactCaseMicros, 200 / 3);
  assert.equal(trial.summary.providerRequests, 4);
  assert.equal(trial.summary.promptTokens, 800);
});
