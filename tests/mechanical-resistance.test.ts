import assert from "node:assert/strict";
import test from "node:test";
import { mechanicalResistance } from "../modules/mechanic-intelligence/domain/mechanical-resistance";

test("a repeated manual effort change with a disconnected drive localizes mechanical resistance only", () => {
  const question = "What does this localize and does it establish a failed motor?";
  const report = "On the guarded fixture the motor was disconnected throughout repeated runs. Manual input measured 8 N·m through most travel and 21 N·m through the same region. The motor rating is 14 N·m.";
  const actual = mechanicalResistance([report, question]);
  assert.match(actual?.detail ?? "", /localizes resistance to the tested mechanical path.*does not.*prove a failure in the powered drive/);
  assert.match(actual?.detail ?? "", /rating is not a measurement/);
  assert.equal(mechanicalResistance([report.replace("was disconnected", "remained connected"), question]), undefined);
  assert.equal(mechanicalResistance([report.replace("21 N·m", "8 N·m"), question]), undefined);
});

test("local relative hand effort qualifies without a numeric active-drive measurement", () => {
  const result = mechanicalResistance([
    "On the test fixture with the drive uncoupled, repeated checks took greater hand effort in one small part of travel than elsewhere.",
    "Its label lists a torque rating. What finding does this support about the mechanical path?",
  ]);
  assert.match(result?.detail ?? "", /powered drive disconnected/);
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

test("removed load and guide differ from installed movement at the affected travel position", () => {
  const report = "In an off-vehicle test the removed positioning actuator moved through its full travel without payload or its installed rails. In service, the actuator slows at mid travel under installed load.";
  const objective = "Does the unloaded run rule out a fault on the vehicle? What needs to be matched?";
  const result = mechanicalResistance([report, objective]);
  assert.match(result?.detail ?? "", /does not rule out/);
  assert.match(result?.nextChecks.join(" ") ?? "", /installed load.*affected travel position.*guides/);
  assert.equal(mechanicalResistance([report.replace("without payload or its installed rails", "with the complete installed load and calibration"), objective]), undefined);
});

test("an isolated record with unmeasured installed travel names the missing observation", () => {
  const result = mechanicalResistance([
    "The actuator ran on a fixture without installed load. Under loaded operation in the vehicle, actual travel was not recorded.",
    "What does the missing evidence mean and can it establish a drive fault?",
  ]);
  assert.match(result?.title ?? "", /does not establish the loaded response/);
  assert.match(result?.nextChecks.join(" ") ?? "", /travel position.*same command.*independently documented movement/);
});

test("a named drive separated from its linkage supplies passive evidence only when bound to the hand check", () => {
  for (const name of ["linear cassette", "positioning spindle"]) {
    const noun = name.split(" ").at(-1)!;
    const facts = "The technician detached the " + name + " from its mounting linkage. In repeated runs the linkage needed more hand effort near one end of travel with the " + noun + " removed.";
    const ask = "What mechanical path is resisting, and is the rated output evidence of a drive fault?";
    assert.match(mechanicalResistance([facts, ask])?.detail ?? "", /localizes resistance.*rating is not a measurement/);
    assert.equal(mechanicalResistance([facts.replace("with the " + noun + " removed", "with the drive coupled"), ask]), undefined);
  }
});

test("categorical off-load and attached-load records do not establish comparable physical response", () => {
  const result = mechanicalResistance([
    "The drive was checked on a bench without payload. The actuator is reported to hesitate with the payload attached on the vehicle.",
    "Can the bench check establish whether the installed actuator is faulty?",
  ]);
  assert.match(result?.title ?? "", /does not establish the loaded response/);
  assert.match(result?.nextChecks.join(" ") ?? "", /installed load.*same command.*independently documented movement/);
});

test("moving a nominal rating before the manual record does not change the passive finding", () => {
  const rating = "The motor label gives a nominal rating of 12 N·m";
  const passive = "manual input took 4 N·m through most travel and 16 N·m in the same region on repeated checks";
  const question = "What does this localize and does the rating prove a drive fault?";
  for (const evidence of [rating + ", " + passive + ".", passive + ". " + rating + "."]) {
    const result = mechanicalResistance(["The motor was disconnected on the fixture.", evidence, question]);
    assert.match(result?.detail ?? "", /localizes resistance.*rating is not a measurement/);
  }
});

test("the detached drive may be the subject, object, or source of separation", () => {
  const hand = "Repeated manual input was 7 N·m through most of travel and 16 N·m in the same region.";
  const ask = "What mechanical path is resisting, and does this prove the motor failed?";
  for (const detached of [
    "The actuator was disconnected.",
    "The technician removed the actuator from the test linkage.",
    "The linkage was uncoupled from the drive.",
    "The linkage was checked without the motor attached.",
  ]) assert.match(mechanicalResistance([detached, hand, ask])?.detail ?? "", /localizes resistance/);
  assert.equal(mechanicalResistance(["The mechanic did not remove the actuator from the test linkage.", hand, ask]), undefined);
});

test("a rated drive must be the same drive uncoupled during the repeated passive check", () => {
  for (const drive of ["screw cartridge", "linear slide drive"]) {
    const rating = "The " + drive + " carries a nominal thrust.";
    const response = "With the " + drive + " detached from the hatch mechanism, the technician repeatedly needed more hand effort near the same end of guide travel.";
    const ask = "Which mechanical path is resisting, and does the rating establish a failure?";
    for (const evidence of [[rating, response], [response, rating]]) {
      assert.match(mechanicalResistance([...evidence, ask])?.detail ?? "", /localizes resistance.*rating is not a measurement/);
    }
    assert.equal(mechanicalResistance([rating, response.replace(drive, "position indicator"), ask]), undefined);
  }
});

test("an explicitly unmeasured effort claim does not establish passive resistance", () => {
  const result = mechanicalResistance([
    "The motor was disconnected in repeated checks. Manual input was not measured. The guide label lists 7 N·m through most travel and 14 N·m in one region.",
    "Which mechanical path is resisting and does this prove motor failure?",
  ]);
  assert.equal(result, undefined);
});
