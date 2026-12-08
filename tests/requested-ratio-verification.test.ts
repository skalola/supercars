import assert from "node:assert/strict";
import test from "node:test";
import { incompatiblePublishedQuantity } from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

test("a valid physical difference cannot complete a dimensionless objective", () => {
  for (const [question, unit] of [
    ["A compressor inlet reads 90 kPa absolute and its outlet reads 270 kPa absolute. Calculate the pressure ratio.", "kPa"],
    ["Two encoders report 630 rpm and 210 rpm. What is the speed ratio?", "rpm"],
    ["The swept volume is 375 mL with 50 mL of clearance. Compute its geometric compression ratio.", "mL"],
  ]) {
    assert.equal(incompatiblePublishedQuantity([question], [{unit}])?.target, "ratio");
  }
});

test("a ratio supplied as an input does not invalidate a speed output", () => {
  assert.equal(incompatiblePublishedQuantity(["The reduction ratio is 3:1. What is the output rpm?"], [{unit:"rpm"}]), undefined);
});
