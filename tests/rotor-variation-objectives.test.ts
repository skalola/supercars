import assert from "node:assert/strict";
import test from "node:test";
import { workshopMeasuredLimits } from "../modules/mechanic-intelligence/domain/workshop-measured-limits";

const ask = "does it pass the variation check, and does that alone establish remaining service thickness?";
const report = "the rear disc has a measured thickness variation of 0.032 mm. the maximum thickness variation for this disc is 0.025 mm";
test("variation above its limit still leaves absolute thickness unknown", () => {
  const result = workshopMeasuredLimits(report, ask);
  assert.match(result?.title ?? "", /0.007 mm above the maximum/);
  assert.match(result?.detail ?? "", /absolute thickness.*minimum service thickness/);
});
test("another disc's limit and a minimum thickness are ineligible references", () => {
  assert.equal(workshopMeasuredLimits(report.replace("this disc", "the front disc"), ask), undefined);
  assert.equal(workshopMeasuredLimits(report.replace("maximum thickness variation", "minimum service thickness"), ask), undefined);
});
