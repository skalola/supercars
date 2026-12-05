import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const replay = (...messages: string[]) => replayMechanicConversation(messages, {})!.guidance;
const leak = "Cylinder 2 leak-down at compression TDC. ";
test("applies observed escape paths under static sealing conditions", () => {
  for (const [outlet, path] of [["throttle body", /intake valve/], ["tailpipe", /exhaust valve/],
    ["oil filler", /rings normally/], ["coolant reservoir", /head gasket or cracked/],
    ["adjacent cylinder", /between cylinders/]] as const) {
    const result = replay(leak, "I heard air escaping from the " + outlet + ".");
    assert.match(result.detail, path, outlet);
    assert.equal(result.showParts, undefined);
  }
  assert.match(replay(leak + "No hiss at the intake, but air escaped from the exhaust.").title, /exhaust valve/);
  assert.match(replay(leak + "Air escapes from adjacent cylinder 3.").title, /between cylinders/);
  assert.match(replay(leak + "Air escapes from the intake and exhaust.").title, /More than one/);
  assert.match(replay(leak + "Low compression. Leakage is within the limit.").detail, /cylinder filling/);
});

test("wrong position, non-observations, and a different cylinder cannot establish a path", () => {
  for (const text of [
    "Cylinder leak-down at exhaust TDC. Air escaped from the intake.",
    "Was cylinder 2 at compression TDC? Air escaped from the intake on the leak-down test.",
    "Cylinder leak-down. It wasn't at compression TDC. Air escaped from the intake.",
    leak + "It moved off TDC. Air escaped from the intake.",
    leak + "Could air escape from the intake?", leak + "No air escaped from the intake.",
    leak + "Cylinder 1 had air escaping at the intake.",
    leak + "Where was the leak? A) Air escaped from the intake B) Air escaped from the exhaust",
  ]) assert.doesNotMatch(replay(text).title, /Check intake valve|Check exhaust valve/, text);
  assert.doesNotMatch(replay(leak, "Different cylinder now. Air escaped from the intake.").title, /Check intake valve/);
  assert.equal(replay(leak + "Air escaped from the intake. Brake pedal goes to the floor.").urgency, "IMMEDIATE");
});

test("cranking comparisons retain cylinder identifiers, ties, units and missing order", () => {
  const prefix = "Cranking compression, same conditions. ";
  assert.match(replay(prefix + "Cylinder 5: 127 psi, cylinder 1: 153 psi.").title, /Cylinder 5 is lowest/);
  const tied = replay(prefix + "In cylinder order: 9, 8, 8 and 10 bar.");
  assert.match(tied.title, /Cylinders 2 and 3 are lowest/);
  assert.match(tied.detail, /2 bar/);
  assert.match(replay(prefix + "9, 7 and 8 bar.").title, /Reading 2/);
  assert.match(replay(prefix + "8, 8 and 8 bar.").title, /equal/);
  for (const sample of ["Cylinder 1: 8 bar, cylinder 1: 7 bar.", "Cylinder 1: 8 bar, cylinder 3: 110 psi.",
    "The firing order readings were 8, 7 and 6 bar."]) assert.match(replay(prefix + sample).title, /Confirm/);
  assert.match(replay("Cranking compression, 175, 130 and 177 psi.").title, /Confirm/);
  assert.match(replay("Cranking compression, 175, 130 and 177 psi. Were these under the same conditions?").title, /Confirm/);
  assert.match(replay("Relative compression showed even peaks.").detail, /absolute pressure/);
});

test("wet comparisons are conditional on the cylinder and common cranking conditions", () => {
  const prefix = "Cylinder 3 compression, same conditions. ";
  assert.match(replay(prefix + "Dry 90 psi, wet 125 psi.").title, /35 psi higher/);
  assert.match(replay(prefix + "Wet 125 psi, dry 90 psi.").detail, /ring or bore/);
  assert.match(replay(prefix + "Dry 95 psi, wet 95 psi.").detail, /valve and head/);
  assert.match(replay(prefix + "Dry 95 psi, cylinder 2 wet 105 psi.").title, /Match the dry/);
});

test("a reported leakage percentage requires an applicable maximum on the same setup", () => {
  const observed = leak + "The tester showed 18.5%. Air escaped from the dipstick tube. ";
  assert.match(replay(observed + "Maximum for this test is 12%.").detail, /6.5 percentage points above/);
  assert.match(replay(observed + "Maximum for this test is 18.5%.").title, /meets the supplied limit/);
  for (const other of ["Maximum for a different engine is 10%.", "Is the maximum for this test 10%?", "Maximum for this test 110%."])
    assert.doesNotMatch(replay(observed + other).detail, /percentage points|within the supplied maximum/);
});
