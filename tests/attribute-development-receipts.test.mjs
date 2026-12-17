import assert from "node:assert/strict";
import { test } from "node:test";
import { diagnose, trajectory } from "../scripts/mechanic-transfer/attribute-development-receipts.mjs";

test("localizes the first explicit violation and exports only recorded stages", () => {
  const reply = { domain: "A1", runs: [{ trace: { reason: "TOOL_NOT_APPLICABLE" } },
    { trace: { reason: "EVIDENCE_NOT_ELIGIBLE" } }], reply: { text: "private answer" } };
  assert.deepEqual(diagnose(reply), { category: "tool selection", basis: "TOOL_NOT_APPLICABLE", irStep: 2 });
  const converted = trajectory("opaque-id", reply);
  assert.deepEqual(converted.steps.map(step => step.index), [1, 2, 3, 4]);
  assert.doesNotMatch(JSON.stringify(converted), /private answer/);
});

test("does not infer a retrieval or catalog failure from an empty result", () => {
  const reply = { runs: [{ trace: { reason: "NO_APPLICABLE_FINDING", retrieved: [] } }] };
  assert.equal(diagnose(reply).category, null);
});
