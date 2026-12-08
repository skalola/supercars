import assert from "node:assert/strict";
import test from "node:test";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

test("directed fixed reduction preserves the ratio and shaft operand", () => {
  for (const audience of ["SHOP", "OWNER"] as const) {
    const report = "A 5:1 reduction has 2500 rpm at its input.";
    const question = "What output speed follows from the stated reduction?";
    const result = resolveEngineeringRequest([report, question], audience);
    assert.match(result?.title ?? "", /500 rpm/);
    assert.deepEqual(result?.calculations[0]?.args, ["q1", "q0"]);
    for (const invalid of [
      "The time is 5:1. Input shaft speed is 2500 rpm.",
      "A 5:0 reduction has 2500 rpm at its input.",
      "A 5:1 reduction might be engaged. Input shaft speed is 2500 rpm.",
      "A 5:1 reduction is slipping. Input shaft speed is 2500 rpm.",
      "A 5:1 reduction has 2500 rpm at its output.",
    ]) assert.doesNotMatch(resolveEngineeringRequest([invalid, question], audience)?.title ?? "", /500 rpm/);
  }
});
