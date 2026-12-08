import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import test from "node:test";
import { hasCommercialBenchmarkGate } from "@/modules/intelligence-orchestration/domain/benchmark-gate";
import receipt from "@/modules/intelligence-orchestration/domain/commercial-benchmark-receipt.json";

test("commercial capability receipts match the current evaluators and require every measured outcome", () => {
  execFileSync(process.execPath, ["scripts/commercial-benchmark-receipt.mjs", "--check"]);
  assert.equal(hasCommercialBenchmarkGate("MECHANIC"), false);
  for (const product of ["SERVICE", "PARTS"] as const) {
    assert.equal(hasCommercialBenchmarkGate(product), true);
    const broken = structuredClone(receipt);
    broken.products[product].cases[0].passed = false;
    assert.equal(hasCommercialBenchmarkGate(product, broken), false);
    broken.products[product].cases.shift();
    assert.equal(hasCommercialBenchmarkGate(product, broken), false);
  }
});
