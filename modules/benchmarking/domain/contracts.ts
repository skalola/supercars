export const BENCHMARK_CONTRACT_VERSION = "1.0.0" as const;

export const BENCHMARK_PRODUCTS = [
  "VEHICLE_RESOLUTION",
  "MAINTENANCE_INTELLIGENCE",
  "MECHANIC_INTELLIGENCE",
  "FITMENT_INTELLIGENCE",
] as const;

export type BenchmarkProduct = (typeof BENCHMARK_PRODUCTS)[number];
export type BenchmarkDisposition = "ACTION" | "ABSTAIN" | "REJECT";

export type BenchmarkScenario<Input = unknown> = {
  id: string;
  title: string;
  product: BenchmarkProduct;
  fixtureLicense: "SYNTHETIC" | "PERMITTED_PUBLIC" | "LICENSED";
  input: Input;
  expected: {
    disposition: BenchmarkDisposition;
    codes: ReadonlyArray<string>;
    requiredEvidenceIds: ReadonlyArray<string>;
    relevantCandidateIds: ReadonlyArray<string>;
  };
};

export type BenchmarkTelemetry = {
  durationMs: number;
  databaseQueries: number;
  rowsRead: number;
  providerCalls: number;
  cacheHits: number;
  aiCalls: number;
  aiInputTokens: number;
  aiOutputTokens: number;
  estimatedCostMicros: number;
};

export type BenchmarkOutcome = {
  disposition: BenchmarkDisposition;
  codes: ReadonlyArray<string>;
  evidenceIds: ReadonlyArray<string>;
  rankedCandidateIds: ReadonlyArray<string>;
  warnings: ReadonlyArray<string>;
  unresolvedAttributes: ReadonlyArray<string>;
  telemetry: BenchmarkTelemetry;
};

export type BenchmarkCaseResult = {
  scenarioId: string;
  product: BenchmarkProduct;
  passed: boolean;
  dispositionCorrect: boolean;
  codesCorrect: boolean;
  falseAction: boolean;
  abstentionCorrect: boolean | null;
  evidenceCoverage: number;
  topKRelevant: boolean | null;
  missingEvidenceIds: string[];
  missingCodes: string[];
  outcome: BenchmarkOutcome;
};

export type BenchmarkSummary = {
  scenarioCount: number;
  passedCount: number;
  failedCount: number;
  accuracy: number;
  falseActionRate: number;
  abstentionAccuracy: number | null;
  averageEvidenceCoverage: number;
  topKRelevance: number | null;
  latencyMs: { p50: number; p95: number; max: number };
  totals: Omit<BenchmarkTelemetry, "durationMs">;
};

export type BenchmarkRun = {
  contractVersion: typeof BENCHMARK_CONTRACT_VERSION;
  suiteId: string;
  suiteVersion: string;
  generatedAt: string;
  results: BenchmarkCaseResult[];
  summary: BenchmarkSummary;
};

export type BenchmarkEvaluator<Input = unknown> = (
  scenario: BenchmarkScenario<Input>,
) => Promise<BenchmarkOutcome> | BenchmarkOutcome;
