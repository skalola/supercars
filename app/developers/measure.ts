"use server";

import { calculateEngineering } from "@/modules/mechanic-intelligence/domain/engineering-tools";
import { benchExamples, type BenchId } from "@/components/developers/showcase/bench-examples";

// Public bench uses two bounded numbers and a fixed operation. No model, tenant data or persistence.
export async function measureBench(id: BenchId, a: number, b: number) {
  const sample = benchExamples.find((item) => item.id === id);
  if (
    !sample ||
    ![a, b].every((n) => typeof n === "number" && Number.isFinite(n) && Math.abs(n) <= 1_000_000)
  )
    return { ok: false, reason: "INVALID_INPUT" } as const;
  return calculateEngineering(sample.id, [
    { value: a, unit: sample.unitA },
    { value: b, unit: sample.unitB },
  ]);
}
