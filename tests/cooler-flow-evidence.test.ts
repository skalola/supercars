import assert from "node:assert/strict";
import test from "node:test";
import { timedVolumeCalculation } from "../modules/mechanic-intelligence/domain/timed-volume";

test("cooler temperature evidence calls for a flow measurement", () => {
  const report = "The ATF cooler inlet feels warm and the outlet feels cooler";
  assert.match(timedVolumeCalculation(report, "Does that verify adequate flow?")?.detail ?? "", /measure the cooler circuit/);
  assert.equal(timedVolumeCalculation(report, "Which fluid do I use?"), undefined);
  assert.equal(timedVolumeCalculation(report + ". Measured flow is 3 L/min", "Does that verify adequate flow?"), undefined);
});
