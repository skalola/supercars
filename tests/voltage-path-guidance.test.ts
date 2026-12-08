import assert from "node:assert/strict";
import test from "node:test";
import { voltagePathGuidance } from "../modules/mechanic-intelligence/domain/voltage-path-guidance";

const conditions = "both measured relative to the same battery negative post at the same instant";
function compare(pair: string, question = "What is the voltage drop?", event = conditions) {
  return voltagePathGuidance([`${pair}, ${event}. ${question}`]);
}
const pair = "The battery positive post reads 12.46 V and the wiper supply stud reads 11.79 V";

test("calculates a signed terminal difference in the direction of the electrical path", () => {
  assert.match(compare(pair)!.title, /feed-path drop: 0.67 V/);
  assert.match(compare(pair.replace("12.46", "12.48"))!.title, /feed-path drop: 0.69 V/);
  assert.match(compare("The pump ground pin reads 420 mV and battery negative post reads 0.02 V")!.title, /return-path drop: 0.4 V/);
  assert.match(compare("The positive battery post is 13.7 V and the alternator output stud is 13.5 V")!.title, /output-path drop: -0.2 V/);
  assert.match(compare("The supply pin is 10 V and the positive battery post is 10 V")!.title, /feed-path drop: 0 V/);
});

test("requires comparable observed endpoints for the requested circuit", () => {
  for (const event of ["at the same instant", "relative to the same reference but measured separately", "relative to the same reference. The lights came on at the same time"]) {
    assert.ok(compare(pair, undefined, event)?.question);
  }
  assert.ok(compare(pair, "What ground voltage drop does this show?")?.question);
  assert.ok(compare("If " + pair)?.question);
  assert.equal(compare(pair + " on a PWM circuit"), undefined);
  assert.equal(compare(pair + " on the traction circuit"), undefined);
  assert.equal(compare(pair.replace("12.46", "350")), undefined);
  assert.equal(compare(pair + " on the 48 V system"), undefined);
  assert.equal(compare(pair.replace("wiper supply stud", "motor output pin")), undefined);
  assert.equal(voltagePathGuidance(["The feed pin reads 12 V.", "The battery positive post reads 13 V. What drop do those readings show?"]), undefined);
});

test("separates an arithmetic difference from a confirmed loaded loss", () => {
  const result = compare("While cranking the battery positive post measures 10.9 V and the starter feed stud measures 10.1 V",
    undefined, "both relative to the same reference");
  assert.match(result!.detail, /differ by 0.8 V/);
  assert.match(result!.question!, /captured together/);
  assert.doesNotMatch(result!.title, /signed/i);
});

test("keeps both loaded path outcomes and an unmeasured path distinct", () => {
  function assess(findings: string) {
    return voltagePathGuidance([`Under the same load ${findings}. Which path should be checked next?`]);
  }
  assert.equal(assess("the return drop meets the service limit but the feed drop exceeds it")?.nextTest, "LOCALIZE_FEED_LOSS");
  assert.equal(assess("the ground drop exceeds the service limit and the positive drop meets it")?.nextTest, "LOCALIZE_RETURN_LOSS");
  assert.equal(assess("the feed drop meets the service limit. I did not measure the return drop")?.nextTest, "CHECK_RETURN_UNDER_LOAD");
  assert.equal(assess("the return drop meets the service limit and the positive drop meets it")?.title, "Both paths met their limits");
  assert.equal(assess("the return drop exceeds the service limit and the positive drop exceeds it")?.title, "Both paths exceeded their limits");
  assert.equal(assess("the positive drop meets the service limit but the feed drop exceeds it"), undefined);
  assert.equal(assess("the positive drop meets it but the ground drop exceeds it"), undefined);
});

test("identifies the requested segment separately from the signed difference and checks a quoted value", () => {
  const pair = "The positive battery post reads 13.5 V and the alternator output stud reads 14.2 V";
  assert.equal(compare(pair, "Which segment accounts for the reported 700 mV difference?")?.title, "Output stud to battery positive");
  assert.match(compare(pair, "Which segment accounts for the reported 0.8 V difference?")!.question!, /Which terminal readings/);
});
