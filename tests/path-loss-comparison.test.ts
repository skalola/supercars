import test from "node:test";
import assert from "node:assert/strict";
import { resolveSiteComparison } from "../modules/mechanic-intelligence/domain/site-comparison-objective";
import { fixedReductionSpeed } from "../modules/mechanic-intelligence/domain/physics/fixed-reduction";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";

test("path identity follows the greater converted loss, with no winner at equality", () => {
  const report = "In a loaded circuit the return drops 0.8 V and the feed drops 900 mV. Which path has the larger loss, and by how much?";
  assert.match(resolveSiteComparison([report])?.title ?? "", /feed path loses 0.1 V/);
  assert.match(resolveSiteComparison([report.replace("900", "800")])?.title ?? "", /equal loss/);
  for (const invalid of [report.replace("loaded", "unloaded"),report.replace("feed drops","return drops"),report.replace("and the feed","and later the feed")])
    assert.equal(resolveSiteComparison([invalid]), undefined);
});

test("active slip disqualifies nominal speed inference in either direction", () => {
  const report = "A belt slips while the output turns at 600 rpm. The nominal reduction is 3:1. Can we determine the actual input shaft speed?";
  assert.equal(fixedReductionSpeed(describeProblem([report]))?.status, "MISSING_EVIDENCE");
  assert.equal(fixedReductionSpeed(describeProblem([report.replace("A belt slips","If a belt slips")])), undefined);
});
