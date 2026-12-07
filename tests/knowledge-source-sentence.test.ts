import assert from "node:assert/strict";
import test from "node:test";
import { hasCompleteSourceSentence } from "../modules/mechanic-intelligence/domain/source-sentence";

test("extracted source sentences retain negation, decimals, units and limiting conditions", () => {
  const passage = "The bulletin does not say the assembly is interchangeable. The limit is 0.25 mm only for the specified revision.";
  assert.ok(hasCompleteSourceSentence(passage, "The limit is 0.25 mm only for the specified revision."));
  for (const truncated of ["the assembly is interchangeable.", "The limit is 0.25 mm", "25 mm only for the specified revision."]) {
    assert.equal(hasCompleteSourceSentence(passage, truncated), false);
  }
});
