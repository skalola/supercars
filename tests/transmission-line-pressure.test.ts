import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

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
