import { performance } from "node:perf_hooks";
import { MAKER_SITE_CONFIGS } from "@/lib/maker-sites/config";
import { manufacturerMechanicProfiles } from "@/lib/mechanic-assistant/profile-registry";
import { MECHANIC_FOUNDATION_SCENARIOS, MECHANIC_FOUNDATION_SUITE } from "@/modules/benchmarking/domain/mechanic-foundation-fixtures";
import { runBenchmarkSuite } from "@/modules/benchmarking/domain/runner";
import { evaluateCommercialIntelligence } from "@/modules/intelligence-orchestration/application/evaluate-intelligence";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { buildMechanicCoverageMatrix, MECHANIC_COVERAGE_SYSTEMS } from "@/modules/mechanic-intelligence/domain/coverage";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "@/modules/mechanic-intelligence/domain/vehicle-system-knowledge";
import { VEHICLE_RESOLUTION_CONTRACT_VERSION } from "@/modules/vehicle-resolution/domain/contracts";

async function main() {
  const baseline = await runBenchmarkSuite({
    suiteId: MECHANIC_FOUNDATION_SUITE.id,
    suiteVersion: MECHANIC_FOUNDATION_SUITE.version,
    scenarios: MECHANIC_FOUNDATION_SCENARIOS,
    async evaluate({ input }) {
      const startedAt = performance.now();
      const candidate = {
        makeId: input.makeSlug, makeName: input.makeSlug, makeSlug: input.makeSlug,
        modelId: input.modelSlug, modelName: input.modelSlug, modelSlug: input.modelSlug,
        year: null, variant: null, match: "NORMALIZED_EXACT" as const,
      };
      const evaluation = await evaluateCommercialIntelligence({
        request: {
          product: "MECHANIC", vehicle: { mode: "MODEL", make: input.makeSlug, model: input.modelSlug },
          symptoms: [{ code: input.system, description: input.symptom, reportedBy: "OWNER", observedAt: null, mileage: null }],
        },
        resolution: {
          contractVersion: VEHICLE_RESOLUTION_CONTRACT_VERSION, mode: "MODEL", status: "RESOLVED",
          vin: null, candidate, candidates: [candidate], unresolvedAttributes: [...(input.unresolved ?? [])], evidence: [],
        },
        repositories: {
          async maintenanceRules() { return []; },
          async mechanicRecommendations() { return { recommendations: [], evidence: [] }; },
          async fitmentPart() { return null; },
        },
      });
      if ("error" in evaluation) throw new Error(evaluation.error);
      return {
        disposition: evaluation.disposition, codes: evaluation.codes, evidenceIds: evaluation.evidence.map(({ id }) => id),
        rankedCandidateIds: evaluation.recommendations.map(({ code }) => code),
        warnings: evaluation.warnings, unresolvedAttributes: evaluation.unresolvedAttributes,
        telemetry: { durationMs: performance.now() - startedAt, databaseQueries: 0, rowsRead: 0,
          providerCalls: 0, cacheHits: 0, aiCalls: 0, aiInputTokens: 0, aiOutputTokens: 0, estimatedCostMicros: 0 },
      };
    },
  });
  console.log(JSON.stringify({
    executionMode: "OFFLINE_SYNTHETIC_BASELINE",
    independentReview: "PENDING",
    profiles: [...Object.values(MECHANIC_GENERAL_PROFILES), ...manufacturerMechanicProfiles],
    systems: MECHANIC_COVERAGE_SYSTEMS,
    consumerKnowledge: VEHICLE_SYSTEM_KNOWLEDGE.map(({ id, label, source }) => ({ id, label, source })),
    coverage: buildMechanicCoverageMatrix(MAKER_SITE_CONFIGS.filter(({ enabled }) => enabled)),
    baseline,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Mechanic foundation report failed.");
  process.exitCode = 1;
});
