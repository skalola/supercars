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
