import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

function replay(...messages: string[]) {
  return replayMechanicConversation(messages, {})!.guidance;
}

const setup = "Automatic transmission main line pressure, same sample in drive at idle. ";
test("line pressure target error and gauge service range are separate comparisons", () => {
  const inputs = setup + "Desired line pressure 1 MPa, line gauge reads 9 bar.";
  assert.match(replay(inputs).detail, /1 bar below the command/);
  assert.match(replay(inputs).question ?? "", /gauge pressure range/);
  const result = replay(inputs, "The shop spec for this test is 875 to 925 kPa.");
  assert.match(result.title, /within the supplied range/);
  assert.match(result.detail, /1 bar below the command/);
  assert.equal(result.showParts, undefined);
  const partial = "Transmission line pressure in Drive at idle. Commanded 82 psi.";
  assert.match(replay(partial, "In that same sample the gauge read 76 psi.").detail, /6 psi below/);
  assert.doesNotMatch(replay(partial, "Retest: gauge 75 psi.").detail, /below the command/);
  assert.ok(result.sources.some(source => source.href.includes("11021972")));
});

test("comparison supports gauge-only limits, their boundaries, and both deviation directions", () => {
  const range = " Spec for this test 75 to 85 psi.";
  assert.match(replay(setup + "Gauge reads 75 psig." + range).title, /within/);
  assert.match(replay(setup + "Gauge reads 85 psi." + range).title, /within/);
  assert.match(replay(setup + "Gauge reads 72 psi." + range).title, /3 psi below/);
  assert.match(replay(setup + "Gauge reads 87 psi." + range).title, /2 psi above/);
  assert.match(replay(setup + "Transmission target 1 bar, gauge reads 100 kPa.").detail, /matches the pressure command/);
  assert.match(replay(setup + "Desired 100 psi and gauge 700 kPa. How far off in kPa?").detail, /10.52 kPa above/);
});

test("line pressure readings from different operating conditions require clarification", () => {
  for (const text of [
    "command 88 psi in D, gauge 60 psi in R",
    "command at 95 psi at 700 rpm, gauge 80 psi at 1700 rpm",
    "command 95 psi at 40 C, gauge 80 psi at 82 C",
    "target 95 psi, gauge 80 psi at a different time",
    "target 95 psi, gauge 80 psia",
    "target 95 psi, gauge 80 psi to 110 psi",
    "target 95 psi, gauge 75 psi, gauge 110 psi",
  ]) {
    const result = replay(setup + text);
    assert.ok(result.question, text);
    assert.doesNotMatch(result.detail, /(?:above|below|matches) the (?:pressure )?command/, text);
  }
});

test("command units, sensor data, incorrect circuits and missing operating context keep their meaning", () => {
  assert.match(replay(setup + "Solenoid target 0.7 A, gauge 70 psi.").question ?? "", /pressure target/);
  assert.match(replay(setup + "Requested 90 psi, reported actual 80 psi on the scanner.").question ?? "", /physical gauge/);
  assert.match(replay("Transmission line pressure in drive at idle. Target 75 psi, gauge 60 psi. Same sample?").question ?? "", /same selected gear/);
  assert.match(replay(setup + "Command 75 psi. I never observed gauge 60 psi.").question ?? "", /physical gauge/);
  assert.match(replay("Transmission line pressure command 600 kPa. Gauge 590 kPa.").question ?? "", /same selected gear/);
  assert.match(replay("Transmission line pressure command 600 kPa. Gauge 590 kPa.",
    "Yes, same sample in drive at idle.").detail, /10 kPa below/);
  assert.doesNotMatch(replay(setup + "Desired 110 psi, cooler port gauge 68 psi.").title, /delivered transmission pressure/);
  assert.equal(replay(setup + "Command 100 psi; gauge 78 psi. Now the brake pedal goes to the floor.").urgency, "IMMEDIATE");
  assert.match(replay(setup + "Gauge reads 70 psi. A) Command 85 psi B) Command 50 psi").question ?? "", /pressure target/);
});

test("returns the available pressure with units and requests the missing observation", () => {
  const partial = replay("Automatic transmission line pressure in Drive at idle. The target was 1,150 kPa. No physical gauge was attached.");
  assert.deepEqual(partial.pressureReadings?.command, { value: 1150, unit: "kPa" });
  assert.equal(partial.pressureReadings?.gauge, undefined);
  assert.match(partial.detail, /1150 kPa/);
  assert.equal(partial.nextTest, "REQUEST_PHYSICAL_GAUGE");
  const gaugeOnly = replay(setup + "Gauge reading 78 psi. Is this within spec?");
  assert.equal(gaugeOnly.nextTest, "REQUEST_SERVICE_RANGE");
  assert.match(gaugeOnly.detail, /78 psi/);
});

test("retains separate readings across a mismatch without calculating a loss", () => {
  const r = replay("Transmission line pressure: command 80 psi in Drive at idle. Gauge 5 bar in reverse.");
  assert.deepEqual(r.pressureReadings, { command: { value: 80, unit: "psi" }, gauge: { value: 5, unit: "bar" } });
  assert.equal(r.nextTest, "MATCH_OPERATING_POINT");
  assert.doesNotMatch(r.detail, /(?:above|below|matches) the command/);
});

test("instructions, hypothetical readings, and scan-tool gauges cannot supply an actual pressure", () => {
  for (const proposed of ["Would the gauge read 60 psi?", "If the unit is healthy, gauge 60 psi.", "Next, expect gauge 60 psi.", "The scan-tool gauge read 60 psi."]) {
    const r = replay(setup + "Command 88 psi. " + proposed);
    assert.equal(r.pressureReadings?.gauge, undefined, proposed);
    assert.equal(r.pressureReadings?.command?.value, 88, proposed);
    assert.equal(r.nextTest, "REQUEST_PHYSICAL_GAUGE", proposed);
  }
});

test("an idle pressure can meet its supplied range while delivery at higher load remains open", () => {
  const r = replay(setup + "Gauge 0.52 MPa. Service range for this test 490 to 550 kPa. Does this prove enough flow under full load?");
  assert.equal(r.nextTest, "VERIFY_DELIVERY_AT_LOAD");
  assert.match(r.detail, /0.52 MPa.*within the supplied range/);
  assert.ok(r.question);
});

test("keeps a delivery follow-up scoped to the prior observation, including a one-sided report", () => {
  const r = replay("Automatic transmission main line pressure. Gauge 65 psi.", "Can that gauge reading prove the pump supplies enough flow under load?");
  assert.equal(r.nextTest, "VERIFY_DELIVERY_AT_LOAD");
  assert.equal(r.pressureReadings?.gauge?.value, 65);
  const estimate = replay(setup + "Command 91 psi. Gauge 85 psi was only an estimate.");
  assert.equal(estimate.nextTest, "REQUEST_PHYSICAL_GAUGE");
  assert.equal(estimate.pressureReadings?.gauge, undefined);
});

test("uncertainty about the capture blocks comparison while preserving the recorded values", () => {
  const r = replay(setup + "Target 8 bar. Gauge 7 bar. The records might come from different runs.");
  assert.equal(r.nextTest, "MATCH_OPERATING_POINT");
  assert.match(r.detail, /8 bar.*7 bar/);
  assert.doesNotMatch(r.detail, /below the command/);
});

test("binds intervening gear and speed qualifiers to each named measurement", () => {
  const r = replay("Transmission line pressure. Target in drive at 900 rpm was 0.75 MPa; gauge in reverse read 780 kPa.");
  assert.equal(r.nextTest, "MATCH_OPERATING_POINT");
  assert.deepEqual(r.pressureReadings, { command: { value: 0.75, unit: "MPa" }, gauge: { value: 780, unit: "kPa" } });
  const single = replay("Transmission line pressure: command in drive at idle unavailable; gauge at idle in drive was 74 psi.");
  assert.equal(single.pressureReadings?.command, undefined);
  assert.equal(single.pressureReadings?.gauge?.value, 74);
});

function evaluatePressure(inquiry: string, followUp?: string) {
  const owner = followUp ? replay(inquiry, followUp) : replay(inquiry);
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  assert.equal(shop.result.answer, owner.question ? null : owner.title);
  return { owner, ...shop.result };
}
const during = "During the 2-3 flare, ";
const applyRange = "The C3 apply range for that point is 6 to 8 bar.";
const applyQuestion = " Did C3 apply pressure meet spec?";
const port = "the C3 clutch port gauge read ";

test("keeps main-line pressure, requested pressure and physical clutch feedback distinct", () => {
  for (const observation of ["main-line pressure was normal", "the C3 pressure command was 7 bar", "the K2 clutch port gauge read 7 bar"]) {
    const review = evaluatePressure(during + observation + ". " + applyRange + applyQuestion);
    assert.equal(review.answer, null);
    assert.match(review.owner.question ?? "", /C3 port/);
  }
  const initial = during + "main-line pressure was normal. " + applyRange + applyQuestion;
  assert.match(evaluatePressure(initial, "At that same shift point the C3 clutch port gauge read 510 kPa.").answer ?? "", /below/);
  assert.equal(evaluatePressure(initial, "After the shift the C3 clutch port gauge read 7 bar.").answer, null);
  assert.equal(evaluatePressure(initial, "At that same shift point the C2 clutch port gauge read 7 bar.").answer, null);
});

test("compares a measured clutch pressure only with the matched clutch and test-point specification", () => {
  for (const [value, outcome] of [["0 kPa", /below/], ["490 kPa", /below/], ["0.6 MPa", /meets/], ["800 kPa", /meets/], ["0.9 MPa", /above/]] as const) {
    assert.match(evaluatePressure(during + port + value + ". " + applyRange + applyQuestion).answer ?? "", outcome);
  }
  const data = during + port + "7 bar. ";
  for (const limit of ["The C3 apply range is 6 to 8 bar.", applyRange.replace("C3", "C2"),
    applyRange.replace("6 to 8", "8 to 6"), applyRange + " " + applyRange]) {
    assert.equal(evaluatePressure(data + limit + applyQuestion).answer, null);
  }
  assert.equal(evaluatePressure(data.replace("7 bar", "7mPa") + applyRange + applyQuestion).answer, null);
  assert.equal(evaluatePressure(data + applyRange + " Did C3 apply pressure meet spec after the shift?").answer, null);
  assert.match(evaluatePressure(data + applyRange + " Does C3 apply pressure prove the clutch is holding torque?").answer ?? "", /alone cannot verify torque/);
  const withoutRange = evaluatePressure(data.trim() + applyQuestion, "For that same shift point the C3 apply range is 6 to 8 bar.");
  assert.match(withoutRange.answer ?? "", /meets/);
  assert.match(withoutRange.explanation, /sampled instant/);
  const plain = "My transmission slips shifting into third. The shop said line pressure is normal. Does that mean the clutch is getting enough pressure?";
  assert.match(evaluatePressure(plain, data + applyRange).answer ?? "", /meets/);
});

test("requires simultaneous line and clutch samples for a supplied relative minimum", () => {
  const spec = " The C3 apply minimum for that point is 90% of line pressure.";
  const pair = "same instant: the C3 clutch port gauge read 9 bar, main-line gauge read 1 MPa";
  assert.match(evaluatePressure(during + pair + "." + spec + applyQuestion).answer ?? "", /meets/);
  assert.match(evaluatePressure(during + pair.replace("9 bar", "790 kPa") + "." + spec + applyQuestion).explanation, /79%/);
  assert.equal(evaluatePressure(during + pair.replace("same instant: ", "").replace(", main-line", ". Main-line") + "." + spec + applyQuestion).answer, null);
  assert.equal(evaluatePressure(during + pair.replace("1 MPa", "0 MPa") + "." + spec + applyQuestion).answer, null);
  const initial = during + port + "3 bar." + spec + applyQuestion;
  assert.match(evaluatePressure(initial, "At that same shift point, " + pair + ".").explanation, /90%/);
  assert.equal(evaluatePressure(initial, "At that same shift point, main-line gauge read 1 MPa.").answer, null);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(item => item.id === "A2.A.11");
  assert.equal(task?.evidence?.id, "clutch-apply-pressure-at-shift-point");
});

const storage = "Stop-start transmission accumulator. ";
const pointSpec = "The accumulator minimum at 20 seconds engine-off is 5 bar.";
const fullSpec = "The accumulator minimum throughout the 20-second engine stop is 5 bar.";
const reserveQuestion = " Did the reserve meet spec?";
const measured = "At 20 seconds engine-off the accumulator gauge read ";

test("compares only measured storage pressure from the specified engine-off instant", () => {
  for (const [value, title] of [["0 kPa", /below/], ["490 kPa", /below/], ["0.5 MPa", /meets/], ["700 kPa", /meets/]] as const) {
    assert.match(evaluatePressure(storage + measured + value + ". " + pointSpec + reserveQuestion).answer ?? "", title);
  }
  for (const sample of [
    "After restart the accumulator gauge read 8 bar", "Before auto-stop the accumulator gauge read 8 bar",
    measured.replace("20 seconds", "5 seconds") + "8 bar", measured.replace("accumulator", "main-line") + "8 bar",
    measured.replace("gauge read", "pressure target was") + "8 bar", measured + "7 mPa",
    measured + "8 bar. " + measured + "3 bar",
  ]) assert.equal(evaluatePressure(storage + sample + ". " + pointSpec + reserveQuestion).answer, null);
  const inquiry = storage + "After restart the accumulator gauge read 8 bar. " + pointSpec + reserveQuestion;
  const update = "During that same stop, the accumulator gauge read 4 bar at twenty seconds with the engine still off.";
  assert.match(evaluatePressure(inquiry, update).answer ?? "", /below/);
  assert.equal(evaluatePressure(inquiry, update.replace("that same stop", "another stop")).answer, null);
  assert.match(evaluatePressure(storage + measured + "520 kPa." + reserveQuestion, "For that same stop, " + pointSpec).answer ?? "", /meets/);
});

test("an interval minimum needs the full trace to pass and one low in-window point to fail", () => {
  const review = (obs: string) => evaluatePressure(storage + obs + ". " + fullSpec + reserveQuestion);
  assert.equal(review(measured + "510 kPa").answer, null);
  assert.equal(review(measured.replace("20 seconds", "25 seconds") + "100 kPa").answer, null);
  assert.match(review(measured.replace("20 seconds", "4 seconds") + "0 kPa").answer ?? "", /below/);
  const trace = "The lowest accumulator pressure over the full 20-second engine stop was 5 bar";
  assert.match(review(trace).answer ?? "", /meets/);
  assert.equal(review(trace + ". " + measured + "4 bar").answer, null);
  assert.equal(review(trace.replace("20-second", "10-second")).answer, null);
  assert.match(evaluatePressure(storage + measured + "520 kPa. " + pointSpec + " Does that prove the next engagement is good?").answer ?? "", /cannot verify the next engagement/);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(item => item.id === "A2.A.15");
  assert.equal(task?.evidence?.id, "transmission-engine-off-hydraulic-reserve");
});

test("follows a plain-language engagement delay through hardware identification to the pressure record", () => {
  const delay = "My automatic hesitates going into gear after an auto-stop. What should I check?";
  assert.match(evaluatePressure(delay).owner.question ?? "", /transmission is fitted/);
  assert.match(evaluatePressure(delay, "It uses an accumulator.").owner.title, /pressure during the stop/);
  assert.match(evaluatePressure(delay, "It uses an auxiliary electric pump instead of an accumulator.").answer ?? "", /pump delivery/);
  const update = "During that same stop, " + measured + "380 kPa. " + pointSpec;
  assert.match(replay(delay, "It uses an accumulator.", update).title, /below the supplied minimum/);
  assert.match(evaluatePressure(delay, "It uses an accumulator. " + measured + "380 kPa. " + pointSpec).answer ?? "", /below/);
});
