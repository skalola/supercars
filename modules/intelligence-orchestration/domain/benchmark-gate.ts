import { SYNTHETIC_COMMERCIAL_SCENARIOS } from "@/modules/benchmarking/domain/synthetic-fixtures";
import type { BenchmarkProduct, BenchmarkScenario } from "@/modules/benchmarking/domain/contracts";
import type { IntelligenceProduct } from "./contracts";

const PRODUCT_BENCHMARK: Record<IntelligenceProduct, BenchmarkProduct> = {
  SERVICE: "MAINTENANCE_INTELLIGENCE",
  MECHANIC: "MECHANIC_INTELLIGENCE",
  PARTS: "FITMENT_INTELLIGENCE",
};

export function hasCommercialBenchmarkGate(
  product: IntelligenceProduct,
  scenarios: ReadonlyArray<BenchmarkScenario> = SYNTHETIC_COMMERCIAL_SCENARIOS,
) {
  const relevant = scenarios.filter((scenario) => scenario.product === PRODUCT_BENCHMARK[product]);
  return relevant.length >= 2
    && relevant.some((scenario) => scenario.expected.disposition === "ACTION")
    && relevant.some((scenario) => scenario.expected.disposition !== "ACTION")
    && relevant.every((scenario) => scenario.fixtureLicense !== undefined);
}
