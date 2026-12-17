import { isDropoutSamplingInquiry, dropoutSamplingInquiry } from "../modules/mechanic-intelligence/domain/dropout-sampling-inquiry";
import assert from "node:assert/strict";
import test from "node:test";
import { workshopMeasuredLimits } from "../modules/mechanic-intelligence/domain/workshop-measured-limits";
import { workshopDrivetrainFeedback } from "../modules/mechanic-intelligence/domain/workshop-drivetrain-feedback";
import { inspectWorkshopFields } from "../modules/mechanic-intelligence/domain/workshop-evidence-fields";
import { misfireWindowRate } from "../modules/mechanic-intelligence/domain/misfire-window-rate";
import { continueEngineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";

test("ranges bind to the measured location and unit, independently of sentence order", () => {
  const spec = "service chart for the same conditions specifies 5 to 10 °c at the centre vent";
  const reading = "the centre vent was 4 °c";
  const ask = "is this reading within range?";
  for (const note of [spec + ". " + reading, reading + ". " + spec]) {
    assert.match(workshopMeasuredLimits(note, ask)!.title, /1 °C below the minimum/);
  }
  for (const note of ["if " + reading, reading + ". " + reading, "yesterday " + reading]) {
    assert.equal(workshopMeasuredLimits(spec + ". " + note, ask), undefined);
  }
  const mixedUnits = spec + ". " + reading.replace("°c", "°f");
  assert.match(workshopMeasuredLimits(mixedUnits, ask)!.question!, /in °C/);
  assert.match(workshopMeasuredLimits(mixedUnits, ask, ["9 °c"])!.title, /within range/);
  const toe = "alignment report in degrees: right rear toe -0.2, left rear toe +0.05. the range on this sheet is for total rear toe, -0.2 to -0.1";
  assert.match(workshopMeasuredLimits(toe, "is total toe in range?")!.title, /-0.15 °, within range/);
  for (const wrong of [toe.replace("total rear", "total front"), toe.replace("left rear", "right rear")]) {
    assert.equal(workshopMeasuredLimits(wrong, "is total toe in range?"), undefined);
  }
});

test("a request is different from measured feedback, and a zero wheel signal need not mean a failed sensor", () => {
  const command = "the scanner recorded the 3-4 shift command but has no input or output-speed data";
  const ask = "does this command alone confirm it actually reached fourth gear?";
  assert.match(workshopDrivetrainFeedback(command, ask)!.question!, /at the same instant/);
  assert.equal(workshopDrivetrainFeedback("if " + command, ask), undefined);
  const trace = "abs activates at low speed. during the event only the front left wheel-speed channel fell to 0 while the other three show 5 mph";
  assert.match(workshopDrivetrainFeedback(trace, "where should we inspect first?")!.detail, /actually stopped or slipped/);
  assert.equal(workshopDrivetrainFeedback(trace.replace("during the event", "yesterday"), "where should we inspect first?"), undefined);
});

test("elapsed rates preserve each denominator and do not infer rates per revolution", () => {
  const report = "for the same cylinder 2, the misfire counter gained 3 counts in 1 minute at idle and 1 count in 10 seconds at 1800 rpm";
  assert.match(misfireWindowRate(report, "which had the higher rate per second?", [])!.title, /1800 rpm/);
  assert.equal(misfireWindowRate(report.replace("1 minute", "0 seconds"), "which had the higher rate per second?", []), undefined);
  assert.equal(misfireWindowRate(report, "which had the higher rate per revolution?", []), undefined);
});

test("matching gauge points carry through an explicit temperature confirmation", () => {
  const report = "Piston skirt reads 80.100 mm at the specified gauge point. Bore at its matching point is 80.145 mm. The build sheet specifies 0.035 to 0.055 mm diametral clearance. Does this pair fall within the range?";
  const answer = continueEngineeringCalculation("Both at the specified temperature", report);
  assert.match(answer!.title, /0.045 mm/);
  assert.equal(answer!.question, undefined);
});

test("distinguish missing fields from unreadable, hypothetical and duplicate evidence", () => {
  const fields = [{ source: "reading", pattern: /^probe read (\d+) c$/ }, { source: "reference", pattern: /^limit is (\d+) c$/ }] as const;
  const partial = "probe read 4 c";
  assert.deepEqual(inspectWorkshopFields(partial, fields), { status: "missing-fields", missing: [1] });
  assert.equal(inspectWorkshopFields(partial + ". limit was hard to read", fields).status, "unsupported-clause");
  assert.equal(inspectWorkshopFields("if " + partial, fields).status, "unconfirmed");
  assert.equal(inspectWorkshopFields(partial + ". " + partial, fields).status, "ambiguous");
});

test("complete a missing limit and preserve the units and location across the turn", () => {
  const reading = "we measured 3 °c at the center vent";
  const ask = "is the reading within range?";
  const spec = "service chart for the same conditions specifies 5 to 10 °c at the center vent";
  assert.match(workshopMeasuredLimits(reading, ask)!.question!, /what center-vent range/i);
  assert.match(workshopMeasuredLimits(reading, ask, [spec])!.title, /2 °C below/);
  assert.equal(workshopMeasuredLimits(reading + ". maybe the probe was outside", ask), undefined);
  assert.equal(workshopMeasuredLimits("at the center vent " + reading + ". " + spec, ask), undefined);
});

test("same counter may span two operating points but ambiguous channels cannot be joined", () => {
  const first = "at idle, the misfire counter recorded 4 counts over 20 seconds";
  const second = "it gained 12 counts over 30 seconds at cruise";
  const ask = "which interval had the lower rate per second?";
  assert.match(misfireWindowRate(first + ". " + second, ask, [])!.title, /lower count rate at idle/i);
  for (const other of [second.replace("it", "the knock counter"), second + " at idle", second.replace("it gained ", "")]) {
    assert.equal(misfireWindowRate(first + ". " + other, ask, []), undefined);
  }
});

test("a technician asking to exclude a dropout still needs capture through the symptom", () => {
  const statements = ["across the headlamp, the scope saved raw voltage samples every 2 ms", "the recording ended before the symptom"];
  const note = statements.join(". ");
  for (const ask of ["can this trace rule out a 5 ms dropout?", "can we use the capture to exclude a 5 ms dropout?", "could i rule out a 5 ms dropout?"]) {
    assert.equal(isDropoutSamplingInquiry(note, ask), true);
    assert.match(dropoutSamplingInquiry(statements, ask, new Set())!.detail, /did not cover the symptom/);
  }
  assert.equal(isDropoutSamplingInquiry("no capture available", "can i rule out a dropout?"), false);
  assert.equal(isDropoutSamplingInquiry(note, "can i rule out a failed battery?"), false);
});
