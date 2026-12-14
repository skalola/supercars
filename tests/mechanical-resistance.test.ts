import assert from "node:assert/strict";
import test from "node:test";
import { mechanicalResistance } from "../modules/mechanic-intelligence/domain/mechanical-resistance";

test("a repeated manual effort change with a disconnected drive localizes mechanical resistance only", () => {
  const question = "What does this localize and does it establish a failed motor?";
  const report = "On the guarded fixture the motor was disconnected throughout repeated runs. Manual input measured 8 N·m through most travel and 21 N·m through the same region. The motor rating is 14 N·m.";
  const actual = mechanicalResistance([report, question]);
  assert.match(actual?.detail ?? "", /localizes resistance to the tested mechanical path.*does not.*prove a failed motor/);
  assert.match(actual?.detail ?? "", /rating is not a measurement/);
  assert.equal(mechanicalResistance([report.replace("was disconnected", "remained connected"), question]), undefined);
  assert.equal(mechanicalResistance([report.replace("21 N·m", "8 N·m"), question]), undefined);
});

test("local relative hand effort qualifies without a numeric active-drive measurement", () => {
  const result = mechanicalResistance([
    "On the test fixture with the drive uncoupled, repeated checks took greater hand effort in one small part of travel than elsewhere.",
    "Its label lists a torque rating. What finding does this support about the mechanical path?",
  ]);
  assert.match(result?.detail ?? "", /motor disconnected/);
  assert.match(result?.detail ?? "", /rating is not a measurement/);
});

test("unloaded bench motion does not rule out trouble under installed load and active calibration", () => {
  const result = mechanicalResistance([
    "The actuator moved freely on the bench without installed loads or vehicle calibration.",
    "It stalls under loaded operation in the vehicle. Does free bench motion rule out an actuator problem?",
  ]);
  assert.match(result?.detail ?? "", /does not rule out an actuator or system fault/);
  assert.match(result?.nextChecks.join(" ") ?? "", /installed load and calibration/);
});

test("a label or an active drive test does not stand in for isolated manual resistance evidence", () => {
  const ask = "What finding does this support about the mechanical path?";
  assert.equal(mechanicalResistance([
    "The motor label lists a 12 N·m torque rating. It was detached for repeated checks, but no effort measurements were recorded.",
    ask,
  ]), undefined);
  assert.equal(mechanicalResistance([
    "The motor remained coupled and energized. It took greater hand effort in one small part of travel than elsewhere in repeated checks.",
    ask,
  ]), undefined);
});

test("detachment and tactile resistance project across phrasing and mechanism variations", () => {
  for (const mechanism of ["trunk guide", "seat slider", "roof runner"]) {
    const result = mechanicalResistance([
      "With the drive motor removed from the " + mechanism + ", the technician repeatedly felt extra resistance only near the limit of travel. The motor label has a rating.",
      "Which physical path is resisting movement and does the label prove a motor fault?",
    ]);
    assert.match(result?.detail ?? "", /localizes resistance to the tested mechanical path/);
  }
});
