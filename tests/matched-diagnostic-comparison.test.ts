import assert from "node:assert/strict";
import test from "node:test";
import { matchedDiagnosticComparison as compare } from "../modules/mechanic-intelligence/domain/matched-diagnostic-comparison";

const ask = "What does this comparison establish?";
const baseline = "Before the change, the outlet flutter was present at idle.";
const intervention = "The technician changed only the duct position.";
const changed = "After the change, the outlet flutter was absent at idle.";
const reversal = "The technician restored the original setting of the duct position.";
const restored = "After the reversal, the outlet flutter returned at idle.";
const run = (...statements: string[]) => compare([...statements, ask]);

test("a matched one-axis operating comparison localizes occurrence across systems", t => {
  for (const [subject, original, modified] of [
    ["rail oscillation", "warm at 1800 rpm", "cold at 1800 rpm"],
    ["left wheel hum", "warm while moving", "warm while parked"],
    ["servo chatter", "hot under load", "hot no-load"],
  ]) {
    const result = run(`The ${subject} was present ${original}. The ${subject} was absent ${modified}.`);
    assert.match(result?.title ?? "", /one recorded operating-condition/);
    assert.match(result?.detail ?? "", new RegExp(subject));
    assert.match(result?.nextChecks[0] ?? "", /varying that condition alone/);
    t.diagnostic(JSON.stringify(result));
  }
});

test("a matched reversal supports an observed effect without attributing a failed part", t => {
  const result = run(baseline, intervention, changed, reversal, restored);
  assert.match(result?.title ?? "", /followed the recorded reversal/);
  assert.match(result?.detail ?? "", /duct position.*recorded test/);
  assert.match(result?.nextChecks[0] ?? "", /independent repeat.*mechanism/);

  const other = run("Baseline, the linkage vibration was present under load.",
    "The only change was the fixture preload.", "During the intervention, the linkage vibration cleared under load.",
    "We restored the original state of the fixture preload.", "After restoration, the linkage vibration occurred under load.");
  assert.match(other?.title ?? "", /followed the recorded reversal/);
  t.diagnostic(JSON.stringify([result, other]));
});

test("different conditions and unrecognized setup qualifiers prevent causal verification", () => {
  for (const retest of [
    changed.replace("idle", "cranking"),
    changed.replace("at idle", "at idle on another fixture"),
    changed.replace("at idle", ""),
  ]) assert.match(run(baseline, intervention, retest, reversal, restored)?.title ?? "", /not a matched comparison/);
  const several = run("The driveline buzz was audible warm at 40 mph. The driveline buzz was absent cold at 20 mph.");
  assert.match(several?.title ?? "", /do not isolate a single condition/);
});

test("leaves bundled, absent and ineffective reversals unresolved", () => {
  assert.match(run(baseline, intervention, changed)?.title ?? "", /causally unresolved/);
  assert.match(run(baseline, intervention, "We also moved the test lead.", changed, reversal, restored)?.title ?? "", /causally unresolved/);
  assert.match(run(baseline, intervention, changed, reversal, restored.replace("returned", "was absent"))?.detail ?? "", /did not reproduce/);
  assert.match(run(baseline, intervention, changed.replace("absent", "present"))?.title ?? "", /no observed symptom change/);
});

test("does not promote questions, hypothetical symptoms or a different observable into evidence", () => {
  for (const turns of [
    ["If the outlet flutter was absent at idle, what would that establish?"],
    [baseline, intervention, changed.replace("outlet flutter", "seat vibration"), ask],
    [baseline, intervention, "After the change, the outlet flutter might have been absent.", ask],
    [baseline, intervention, changed, "Is it safe to drive home?"],
    [baseline, intervention, changed, "What does this prove? How much torque is needed?"],
  ]) assert.equal(compare(turns), undefined);
});

test("changing one versus two qualifiers preserves the same disposition across generated labels", () => {
  for (const observable of ["adapter whine", "carriage shake", "valve chatter", "relay click", "seal flutter"]) {
    for (const rpm of [800, 1400, 2200]) {
      const initial = `The ${observable} was present warm at ${rpm} rpm.`;
      const matched = run(initial, `The ${observable} was absent cold at ${rpm} rpm.`);
      const unmatched = run(initial, `The ${observable} was absent cold at ${rpm+100} rpm.`);
      assert.match(matched?.title ?? "", /one recorded operating-condition/);
      assert.match(unmatched?.title ?? "", /do not isolate a single condition/);
    }
  }
});

test("retains an unchanged inherited quantity while naming the held and perturbed axes", t => {
  const panels = [
    [
      "At 45 mph and 1500 rpm the console vibration amplitude measured 0.32 g. At 45 mph and 2300 rpm it stayed at 0.32 g.",
      /engine RPM changed from 1500 rpm to 2300 rpm.*Held in the record: road speed \(45 mph\)/,
    ],
    [
      "Engine speed was held at 1800 rpm. At 25 mph, the cabin drone frequency measured 90 Hz. At 42 mph, it read 0.09 kHz.",
      /road speed changed from 25 mph to 42 mph.*Held in the record: engine RPM \(1800 rpm\)/,
    ],
    [
      "Under light load at 2200 rpm, the feeder pressure was 280 kPa. Under heavy load at 2200 rpm, it stayed the same.",
      /load changed from light load to heavy load.*Held in the record: engine RPM \(2200 rpm\)/,
    ],
    [
      "Engine speed went from 1250 to 2400 rpm while road speed was held at 37 mph. The tunnel hum amplitude was unchanged.",
      /engine RPM changed from 1250 rpm to 2400 rpm.*Held in the record: road speed \(37 mph\)/,
    ],
    [
      "In third gear at 55 mph, the panel vibration was present. In fourth gear at 55 mph, it remained present.",
      /gear changed from gear 3 to gear 4.*Held in the record: road speed \(55 mph\)/,
    ],
  ] as const;
  for (const [report, expected] of panels) {
    const result = run(report);
    assert.match(result?.title ?? "", /stayed the same/, report);
    assert.match(result?.detail ?? "", expected, report);
    t.diagnostic(JSON.stringify(result));
  }
});

test("elapsed time and response magnitude are separate observables", t => {
  const timing = run("At 1200 rpm under load, the valve buzz started after 250 ms. At 1900 rpm under load, it started after 0.25 s.");
  assert.match(timing?.detail ?? "", /valve buzz onset showed no observed change.*elapsed time/);
  assert.match(timing?.detail ?? "", /250 ms and 0.25 s/);
  assert.equal(run("At 1200 rpm under load, the valve buzz started after 250 ms. At 1900 rpm under load, the valve buzz lasted 0.25 s."), undefined);
  assert.equal(run("At 1200 rpm under load, the valve buzz measured 45 dB. At 1900 rpm under load, it measured 45 ms."), undefined);
  assert.equal(run("At 1200 rpm under load, the valve buzz measured 45 dB. At 1900 rpm under load, it measured 45 dBA."), undefined);
  const changed = run("At 1200 rpm under load, the valve buzz measured 45 dB. At 1900 rpm under load, it measured 51 dB.");
  assert.match(changed?.detail ?? "", /sound level.*45 dB and 51 dB/);
  t.diagnostic(JSON.stringify([timing,changed]));
});

test("does not infer a held axis from an omitted value or accept a conflicting held declaration", () => {
  const missing = run("At 1200 rpm and 30 mph, the frame hum measured 51 dB. At 1900 rpm, it measured 51 dB.");
  assert.match(missing?.title ?? "", /do not isolate a single condition/);
  assert.equal(run("Road speed stayed fixed at 30 mph. At 1200 rpm and 30 mph, the frame hum measured 51 dB. At 1900 rpm and 35 mph, it measured 51 dB."), undefined);
  assert.equal(run("Engine speed went from 1200 to 1900 rpm while road speed stayed fixed at 37 mph. Load also changed. The frame hum was unchanged."), undefined);
  assert.equal(run("At 1200 rpm and 30 mph, it measured 51 dB. At 1900 rpm and 30 mph, it measured 51 dB."), undefined);
  assert.equal(run("At 1200 rpm and 30 mph, the left frame hum measured 51 dB. At 1900 rpm and 30 mph, the right frame hum measured 51 dB."), undefined);
});
