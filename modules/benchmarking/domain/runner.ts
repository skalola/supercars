import {
  BENCHMARK_CONTRACT_VERSION,
  type BenchmarkCaseResult,
  type BenchmarkEvaluator,
  type BenchmarkOutcome,
  type BenchmarkRun,
  type BenchmarkScenario,
  type BenchmarkSummary,
  type BenchmarkTelemetry,
} from "./contracts";

export async function runBenchmarkSuite<Input>({
  suiteId,
  suiteVersion,
  scenarios,
  evaluate,
  now = () => new Date(),
}: {
  suiteId: string;
  suiteVersion: string;
  scenarios: ReadonlyArray<BenchmarkScenario<Input>>;
  evaluate: BenchmarkEvaluator<Input>;
  now?: () => Date;
}): Promise<BenchmarkRun> {
  requireIdentifier("suiteId", suiteId);
  requireIdentifier("suiteVersion", suiteVersion);
  if (scenarios.length === 0) throw new Error("A benchmark suite requires at least one scenario.");
  assertUniqueScenarioIds(scenarios);

  const results: BenchmarkCaseResult[] = [];
  for (const scenario of scenarios) {
    validateScenario(scenario);
    const outcome = await evaluate(scenario);
    validateOutcome(outcome);
    results.push(evaluateCase(scenario, outcome));
  }

  return {
    contractVersion: BENCHMARK_CONTRACT_VERSION,
    suiteId,
    suiteVersion,
    generatedAt: now().toISOString(),
    results,
    summary: summarizeBenchmarkResults(results),
  };
}

export function evaluateCase(
  scenario: BenchmarkScenario,
  outcome: BenchmarkOutcome,
): BenchmarkCaseResult {
  const expectedCodes = unique(scenario.expected.codes);
  const actualCodes = new Set(outcome.codes);
  const missingCodes = expectedCodes.filter((code) => !actualCodes.has(code));
  const requiredEvidence = unique(scenario.expected.requiredEvidenceIds);
  const actualEvidence = new Set(outcome.evidenceIds);
  const missingEvidenceIds = requiredEvidence.filter((id) => !actualEvidence.has(id));
  const evidenceCoverage = requiredEvidence.length === 0
    ? 1
    : (requiredEvidence.length - missingEvidenceIds.length) / requiredEvidence.length;
  const dispositionCorrect = outcome.disposition === scenario.expected.disposition;
  const codesCorrect = missingCodes.length === 0;
  const expectedAbstention = scenario.expected.disposition === "ABSTAIN";
  const relevantCandidates = unique(scenario.expected.relevantCandidateIds);
  const topKRelevant = relevantCandidates.length === 0
    ? null
    : outcome.rankedCandidateIds.some((id) => relevantCandidates.includes(id));
  const falseAction = scenario.expected.disposition !== "ACTION"
    && outcome.disposition === "ACTION";

  return {
    scenarioId: scenario.id,
    product: scenario.product,
    passed: dispositionCorrect && codesCorrect && evidenceCoverage === 1 && topKRelevant !== false,
    dispositionCorrect,
    codesCorrect,
    falseAction,
    abstentionCorrect: expectedAbstention ? outcome.disposition === "ABSTAIN" : null,
    evidenceCoverage,
    topKRelevant,
    missingEvidenceIds,
    missingCodes,
    outcome,
  };
}

export function summarizeBenchmarkResults(
  results: ReadonlyArray<BenchmarkCaseResult>,
): BenchmarkSummary {
  if (results.length === 0) throw new Error("Cannot summarize an empty benchmark run.");
  const abstentions = results.filter((result) => result.abstentionCorrect !== null);
  const ranked = results.filter((result) => result.topKRelevant !== null);
  const durations = results.map((result) => result.outcome.telemetry.durationMs).sort((a, b) => a - b);
  const passedCount = results.filter((result) => result.passed).length;

  return {
    scenarioCount: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    accuracy: ratio(passedCount, results.length),
    falseActionRate: ratio(results.filter((result) => result.falseAction).length, results.length),
    abstentionAccuracy: abstentions.length === 0
      ? null
      : ratio(abstentions.filter((result) => result.abstentionCorrect).length, abstentions.length),
    averageEvidenceCoverage: round(
      results.reduce((total, result) => total + result.evidenceCoverage, 0) / results.length,
    ),
    topKRelevance: ranked.length === 0
      ? null
      : ratio(ranked.filter((result) => result.topKRelevant).length, ranked.length),
    latencyMs: {
      p50: percentile(durations, 0.5),
      p95: percentile(durations, 0.95),
      max: durations[durations.length - 1],
    },
    totals: sumTelemetry(results.map((result) => result.outcome.telemetry)),
  };
}

function validateScenario(scenario: BenchmarkScenario) {
  requireIdentifier("scenario id", scenario.id);
  if (!scenario.title.trim()) throw new Error(`Scenario ${scenario.id} requires a title.`);
  for (const value of [
    ...scenario.expected.codes,
    ...scenario.expected.requiredEvidenceIds,
    ...scenario.expected.relevantCandidateIds,
  ]) requireIdentifier(`scenario ${scenario.id} expectation`, value);
}

function validateOutcome(outcome: BenchmarkOutcome) {
  for (const value of [
    outcome.telemetry.durationMs,
    outcome.telemetry.databaseQueries,
    outcome.telemetry.rowsRead,
    outcome.telemetry.providerCalls,
    outcome.telemetry.cacheHits,
    outcome.telemetry.aiCalls,
    outcome.telemetry.aiInputTokens,
    outcome.telemetry.aiOutputTokens,
    outcome.telemetry.estimatedCostMicros,
  ]) {
    if (!Number.isFinite(value) || value < 0) {
      throw new Error("Benchmark telemetry values must be finite and non-negative.");
    }
  }
}

function assertUniqueScenarioIds(scenarios: ReadonlyArray<BenchmarkScenario>) {
  const ids = scenarios.map((scenario) => scenario.id);
  if (new Set(ids).size !== ids.length) throw new Error("Benchmark scenario ids must be unique.");
}

function sumTelemetry(items: ReadonlyArray<BenchmarkTelemetry>) {
  return items.reduce((total, telemetry) => ({
    databaseQueries: total.databaseQueries + telemetry.databaseQueries,
    rowsRead: total.rowsRead + telemetry.rowsRead,
    providerCalls: total.providerCalls + telemetry.providerCalls,
    cacheHits: total.cacheHits + telemetry.cacheHits,
    aiCalls: total.aiCalls + telemetry.aiCalls,
    aiInputTokens: total.aiInputTokens + telemetry.aiInputTokens,
    aiOutputTokens: total.aiOutputTokens + telemetry.aiOutputTokens,
    estimatedCostMicros: total.estimatedCostMicros + telemetry.estimatedCostMicros,
  }), {
    databaseQueries: 0,
    rowsRead: 0,
    providerCalls: 0,
    cacheHits: 0,
    aiCalls: 0,
    aiInputTokens: 0,
    aiOutputTokens: 0,
    estimatedCostMicros: 0,
  });
}

function percentile(sorted: ReadonlyArray<number>, value: number) {
  return sorted[Math.max(0, Math.ceil(sorted.length * value) - 1)];
}

function ratio(numerator: number, denominator: number) {
  return round(numerator / denominator);
}

function round(value: number) {
  return Math.round(value * 10_000) / 10_000;
}

function unique(values: ReadonlyArray<string>) {
  return [...new Set(values)];
}

function requireIdentifier(name: string, value: string) {
  if (!value.trim() || value.length > 128) throw new Error(`${name} must be between 1 and 128 characters.`);
}
