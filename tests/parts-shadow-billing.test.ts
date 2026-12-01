import assert from "node:assert/strict";
import test from "node:test";
import { classifyPartsShadowUsage, partsShadowStatement } from "@/modules/enterprise-billing/domain/parts-shadow-billing";

const measured = { status: "COMPLETED", provider: "GROQ", providerRequests: 1, promptTokens: 400, completionTokens: 115, totalTokens: 515 };

test("records measured tokens separately and excludes failed or uncertain usage", () => {
  assert.deepEqual(classifyPartsShadowUsage(measured, true), { inputTokens: 400, outputTokens: 115, deterministicTurns: 0, disposition: "MEASURED" });
  assert.equal(classifyPartsShadowUsage({ ...measured, status: "FAILED" }, true).disposition, "WAIVED");
  assert.equal(classifyPartsShadowUsage({ ...measured, totalTokens: 600 }, true).disposition, "UNKNOWN_USAGE");
  assert.equal(classifyPartsShadowUsage(measured, false).inputTokens, 0);
  assert.equal(classifyPartsShadowUsage({ ...measured, provider: "NONE", providerRequests: 0 }, true).deterministicTurns, 1);
});

test("reconciles the draft statement with integer cents and rounds each overage line once", () => {
  const statement = partsShadowStatement({ input: BigInt(1_250_000), output: BigInt(350_000), deterministic: BigInt(5_600) }, true);
  assert.equal(statement.subtotalCents, "327020");
  assert.equal(statement.overageCents, "2020");
  assert.equal(statement.overageCeilingCents, 10_000);
  assert.equal(statement.remainingOverageCents, "7980");
  assert.equal(statement.mode, "SHADOW");
  const halfCent = partsShadowStatement({ input: BigInt(1_001_250), output: BigInt(0), deterministic: BigInt(0) });
  assert.equal(halfCent.overageCents, "1");
  const overCap = partsShadowStatement({ input: BigInt(0), output: BigInt(0), deterministic: BigInt(10_000) });
  assert.equal(overCap.remainingOverageCents, "0");
  assert.equal(overCap.exceedsIllustrativeCeiling, true);
});
