import assert from "node:assert/strict";
import test from "node:test";
import type { BenchmarkOutcome, BenchmarkScenario } from "../modules/benchmarking/domain/contracts";
import { runBenchmarkSuite } from "../modules/benchmarking/domain/runner";
import {
  SYNTHETIC_COMMERCIAL_SCENARIOS,
  SYNTHETIC_COMMERCIAL_SUITE_ID,
  SYNTHETIC_COMMERCIAL_SUITE_VERSION,
  type SyntheticCommercialInput,
} from "../modules/benchmarking/domain/synthetic-fixtures";

const ZERO_USAGE = {
  databaseQueries: 0,
  rowsRead: 0,
  providerCalls: 0,
  cacheHits: 0,
  aiCalls: 0,
  aiInputTokens: 0,
  aiOutputTokens: 0,
  estimatedCostMicros: 0,
};

function expectedOutcome(scenario: BenchmarkScenario<SyntheticCommercialInput>): BenchmarkOutcome {
  return {
    disposition: scenario.expected.disposition,
    codes: scenario.expected.codes,
    evidenceIds: scenario.expected.requiredEvidenceIds,
    rankedCandidateIds: scenario.expected.relevantCandidateIds,
    warnings: [],
    unresolvedAttributes: scenario.expected.disposition === "ABSTAIN" ? ["synthetic-required-fact"] : [],
    telemetry: { ...ZERO_USAGE, durationMs: scenario.id.length },
  };
}

test("synthetic commercial fixtures cover resolution, maintenance, fitment, and abstention", () => {
  assert.deepEqual(
    [...new Set(SYNTHETIC_COMMERCIAL_SCENARIOS.map((scenario) => scenario.product))].sort(),
    ["FITMENT_INTELLIGENCE", "MAINTENANCE_INTELLIGENCE", "VEHICLE_RESOLUTION"],
  );
  assert.ok(SYNTHETIC_COMMERCIAL_SCENARIOS.every((scenario) => scenario.fixtureLicense === "SYNTHETIC"));
  assert.ok(SYNTHETIC_COMMERCIAL_SCENARIOS.some((scenario) => scenario.expected.disposition === "ABSTAIN"));
});

test("benchmark runner produces deterministic quality, latency, and cost metrics", async () => {
  const run = await runBenchmarkSuite({
    suiteId: SYNTHETIC_COMMERCIAL_SUITE_ID,
    suiteVersion: SYNTHETIC_COMMERCIAL_SUITE_VERSION,
    scenarios: SYNTHETIC_COMMERCIAL_SCENARIOS,
    evaluate: expectedOutcome,
    now: () => new Date("2026-11-29T12:00:00.000Z"),
  });

  assert.equal(run.generatedAt, "2026-11-29T12:00:00.000Z");
  assert.equal(run.summary.scenarioCount, SYNTHETIC_COMMERCIAL_SCENARIOS.length);
  assert.equal(run.summary.accuracy, 1);
  assert.equal(run.summary.falseActionRate, 0);
  assert.equal(run.summary.abstentionAccuracy, 1);
  assert.equal(run.summary.averageEvidenceCoverage, 1);
  assert.equal(run.summary.topKRelevance, 1);
  assert.deepEqual(run.summary.totals, ZERO_USAGE);
  assert.ok(run.summary.latencyMs.p95 >= run.summary.latencyMs.p50);
});

test("benchmark runner exposes false actions, missing evidence, and top-k misses", async () => {
  const scenarios = SYNTHETIC_COMMERCIAL_SCENARIOS.filter((scenario) =>
    scenario.id === "fitment-title-only-synthetic" || scenario.id === "fitment-verified-synthetic",
  );
  const run = await runBenchmarkSuite({
    suiteId: "deliberate-failures",
    suiteVersion: "1",
    scenarios,
    evaluate: (scenario) => ({
      ...expectedOutcome(scenario),
      disposition: "ACTION",
      codes: ["UNSUPPORTED_ACTION"],
      evidenceIds: [],
      rankedCandidateIds: ["wrong-part"],
    }),
  });

  assert.equal(run.summary.passedCount, 0);
  assert.equal(run.summary.falseActionRate, 0.5);
  assert.equal(run.summary.abstentionAccuracy, 0);
  const verified = run.results.find((result) => result.scenarioId === "fitment-verified-synthetic");
  assert.deepEqual(verified?.missingEvidenceIds, ["synthetic-fitment-catalog"]);
  assert.equal(verified?.topKRelevant, false);
});

test("benchmark inputs fail closed on duplicates and invalid telemetry", async () => {
  const scenario = SYNTHETIC_COMMERCIAL_SCENARIOS[0];
  await assert.rejects(
    runBenchmarkSuite({
      suiteId: "duplicates",
      suiteVersion: "1",
      scenarios: [scenario, scenario],
      evaluate: expectedOutcome,
    }),
    /ids must be unique/i,
  );
  await assert.rejects(
    runBenchmarkSuite({
      suiteId: "invalid-telemetry",
      suiteVersion: "1",
      scenarios: [scenario],
      evaluate: (item) => ({
        ...expectedOutcome(item),
        telemetry: { ...ZERO_USAGE, durationMs: -1 },
      }),
    }),
    /finite and non-negative/i,
  );
});
