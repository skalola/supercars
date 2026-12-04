import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const replay = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const lash = "Cold mechanical intake valve lash on the base circle. ";
const spec = "Cold intake spec 0.18 to 0.24 mm.";
const preload = "Hydraulic lifter preload on the base circle, measured from zero lash. ";

test("exact lash comparisons keep the temperature, valve, units and reference together", () => {
  assert.match(replay(lash + "Measured lash .25 mm. " + spec).title, /0.01 mm above/);
  assert.match(replay(lash + "Measured lash .18 mm. " + spec).title, /within/);
  assert.match(replay(lash + "Measured lash .010 inch. " + spec).title, /0.014 mm above/);
  const result = replay(lash + "Measured lash .13 mm.", "Cold intake spec 0.18 to 0.24 mm.");
  assert.match(result.title, /0.05 mm below/);
  assert.match(result.detail, /seating/);
  assert.equal(result.showParts, undefined);
  for (const message of [
    "Mechanical valve lash on the base circle. Measured lash .30 mm. " + spec,
    lash + "Measured lash .30 mm. Hot intake spec .18 to .24 mm.",
    lash + "Measured lash .30 mm. Cold exhaust spec .18 to .24 mm.",
    lash + "Measured lash .30 mm to .33 mm. " + spec,
    lash + "I didn't measure the lash. Measured .30 mm was an estimate. " + spec,
    lash + "Measured lash .30 mm. A) Spec .18 to .24 mm B) Spec .20 to .26 mm",
  ]) assert.doesNotMatch(replay(message).title, /supplied range/, message);
});

test("passing and nonpassing blades constrain an interval with an exclusive upper bound", () => {
  for (const [blades, expected] of [
    ["0.18 mm blade fits, 0.24 mm blade does not fit.", /within/],
    ["0.24 mm blade fits, 0.26 mm blade does not fit.", /overlaps/],
    ["0.18 mm blade does not fit.", /below/],
    ["0.26 mm blade fits.", /above/],
    ["0.23 mm blade fits, 0.21 mm blade does not fit.", /Match the valve/],
  ] as const) assert.match(replay(lash + blades + " " + spec).title, expected, blades);
  assert.match(replay(lash + "0.05 mm blade does not fit.").detail, /less than 0.05 mm/);
});

test("plunger displacement, adjustment turns and cold-start bleed behavior stay distinct", () => {
  const range = "This lifter spec is .020 to .060 inch.";
  assert.match(replay(preload + "Measured plunger travel .065 inch. " + range).title, /0.005 in above/);
  assert.match(replay(preload + "Measured preload .015 inch. " + range).detail, /noise/);
  assert.match(replay("Hydraulic lifter preload on the base circle. Measured preload .065 inch. " + range).question!, /zero lash/);
  assert.match(replay(preload + "Measured plunger travel .065 inch. Lash spec .02 to .04 inch.").question!, /zero lash/);
  assert.match(replay(lash + "Measured lash 0.30 mm. Lifter spec 0.18 to 0.24 mm.").question!, /same valve/);
  assert.match(replay(preload + "Half a turn past zero lash.").question!, /geometry/);
  assert.match(replay("Can a hydraulic lash adjuster cause a cold start misfire?").detail, /temporarily hold a valve/);
  assert.doesNotMatch(replay("Steering gear lash adjuster preload .06 inch.").title, /valve lash|hydraulic preload/i);
  assert.equal(replay(lash + "Brake pedal goes to the floor.").urgency, "IMMEDIATE");
});
