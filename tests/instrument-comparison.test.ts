import assert from "node:assert/strict";
import test from "node:test";
import { informationalObjective } from "../modules/mechanic-intelligence/domain/informational-objective";

test("measurement identity and comparison conditions determine the next check", () => {
  for (const instrument of ["meter", "gauge", "display"]) {
    assert.match(informationalObjective(`The ${instrument} shows 21 without a unit label. Does this mean 21 amps?`)!.detail, /function.*unit.*setup/);
    assert.match(informationalObjective(`Two ${instrument}s measured 8 and 11 at a different connector. Is the first wrong?`)!.detail, /same measurement location, time/);
    assert.match(informationalObjective(`Two ${instrument}s measured 8 and 11 at the same point simultaneously. Which is accurate?`)!.detail, /calibrated reference/);
    assert.equal(informationalObjective(`The ${instrument} measured 8 V at the same point. How much power is dissipated?`), undefined);
  }
});

test("a number in an inquiry cannot promote an identifier or rating to a measurement", () => {
  assert.match(informationalObjective("The nameplate lists 7 A. Did the motor actually draw 7 A?")!.detail,/actual current through the same component/);
  assert.match(informationalObjective("The bracket has 105 engraved on it. Does that identify its mass in kg?")!.detail,/documented mass, or weigh/);
  assert.equal(informationalObjective("The nameplate lists 7 A. A meter measured 4 A. Did the motor actually draw 4 A?"),undefined);
});
