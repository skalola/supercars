import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const replay = (...messages: string[]) => replayMechanicConversation(messages, {})!.guidance;
const wheel = "Intake centerline on the crank degree wheel. ";
const retainer = "Intake valve lift at the retainers, same lift mode. ";

test("lobe lift uses corresponding lobe dimensions, separate from installed valve travel", () => {
  assert.match(replay("Cam lobe height 1.75 inches, base circle diameter 1.4 inches.").title, /0.35 in/);
  for (const sample of ["base circle radius 18 mm", "base circle diameter 1 inch", "base circle diameter 50 mm",
    "base circle diameter 32 mm to 34 mm", "base circle diameter 32 mm on cylinder 5"]) {
    assert.match(replay("Cylinder 3 cam lobe height 43 mm and " + sample + ".").title, /Confirm/);
  }
  assert.match(replay("Cam lobe height 42.5 mm and base circle diameter 35 mm, what is the lift?").title, /7.5 mm/);
  assert.match(replay("Is the cam lobe height 43 mm and base circle diameter 37 mm?").title, /Confirm/);
});

test("centerline comparison preserves direction and distinguishes scan feedback", () => {
  assert.match(replay(wheel + "Specified 112° ATDC and measured 107° ATDC.").title, /5 crank degrees earlier/);
  assert.match(replay(wheel + "Measured 112° ATDC, specified 107° ATDC.").title, /5 crank degrees later/);
  assert.match(replay(wheel + "Specified 110 degrees ATDC and measured 110 degrees ATDC.").title, /matches/);
  for (const sample of ["Measured 114° BTDC, specified 112° ATDC.", "Specified 110° ATDC. Was it measured 100° ATDC?",
    "Measured 112° ATDC in cam degrees, specified 110° ATDC.", "Measured 112° ATDC. A) Specified 104° ATDC B) Specified 110° ATDC"]) {
    assert.match(replay(wheel + sample).title, /Confirm/);
  }
  assert.match(replay("Intake centerline scanner data. Actual 104 degrees ATDC.").title, /command and feedback/);
  assert.match(replay("Cam timing scan data. Desired and actual differ.").question!, /mechanical timing/);
  assert.match(replay(wheel + "Measured 112° ATDC.", "Retest: specified 110° ATDC.").title, /Confirm/);
});

test("pressure retention, phase and valve travel lead to different checks across turns", () => {
  const start = "Cylinder 4 leak-down at compression TDC. Low cranking compression. Leakage is normal.";
  assert.match(replay(start).question!, /valve lift.*valve timing/);
  assert.match(replay(start, retainer + "Cylinder 2: 10.2 mm, cylinder 4: 8.5 mm.").title, /Cylinder 4 has 1.7 mm less/);
  for (const sample of ["Cylinder 4: 7 mm, cylinder 4: 9 mm.", "Cylinder 2: 9 mm, cylinder 4: 0.4 inch.",
    "Cylinder 2: 8 mm intake, cylinder 4: 7 mm exhaust.", "Cylinder 2: 9 mm at the follower, cylinder 4: 8 mm."]) {
    assert.doesNotMatch(replay(retainer + sample).title, /less valve travel/);
  }
  assert.match(replay("Cylinder leak-down at exhaust TDC, low compression. Could valve timing be off?").title, /test position/);
  assert.equal(replay(retainer + "Now the brake pedal goes to the floor.").urgency, "IMMEDIATE");
});

test("routes questions about images of actuator travel separately from valvetrain lift", () => {
  const question = " Does this independently confirm valve travel?";
  assert.match(replay("The scanner reports the valve opened. I saved a screenshot of that PID plot." + question).title, /displayed signal/);
  assert.doesNotMatch(replay("I saved a screenshot of a camera feed." + question).title, /from the lobe/);
  assert.match(replay("The intake valve barely opens. The rocker has reduced travel. How can I compare valve travel?").title, /from the lobe/);
});
