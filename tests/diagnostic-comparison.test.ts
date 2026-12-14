import assert from "node:assert/strict";
import test from "node:test";
import { prepareSharedInquiry } from "../lib/mechanic-assistant/prepare-shared-inquiry";
import { evaluateMechanicReasoningTrial } from "../lib/mechanic-assistant/evaluate-provider-trial";
import { coupledChangeComparison, traceOriginComparison } from "../modules/mechanic-intelligence/domain/comparison-evidence";

test("a group transfer implicates the group without isolating a single cause", async () => {
  const turns = ["A signal dropout was present. The sensor and lead were moved together from channel 1 to channel 2. The dropout followed them. What does this establish?"];
  for (const role of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry(turns, role);
    const answer = await evaluateMechanicReasoningTrial(trial, { reserve: async () => assert.fail("Unexpected provider") });
    assert.match(answer.guidance.title, /group/);
    assert.match(answer.guidance.nextChecks?.join(" ") ?? "", /only one/);
  }
});

test("separate or merely proposed changes are not evidence of a joint intervention", () => {
  for (const claim of [
    "They changed the terminals separately and the fault disappeared.",
    "We planned to change both fasteners together. The sound disappeared.",
    "We swapped a relay between positions 1 and 2. The fault followed it.",
  ]) assert.equal(coupledChangeComparison([claim + " Which part caused it?"]), undefined);
});

test("localization requires both a unique observed trace and a clear comparison region", () => {
  const testTrace = (report: string) => traceOriginComparison([report + " Where is the source?"]);
  assert.match(testTrace("Fresh oil first appeared at the union. The housing stayed dry.")?.detail ?? "", /union/);
  assert.match(testTrace("Oil first appeared at the filter. Oil first appeared at the union. The pan is dry.")?.title ?? "", /competing/);
  assert.equal(testTrace("The hose was wet. The union was wet."), undefined);
  assert.equal(testTrace("If fluid appeared at the cap, the side was dry."), undefined);
});

test("competing observations and missing chronology prevent localization", () => {
  assert.match(traceOriginComparison(["One observer saw the first stain at a flange. Another said that flange stayed dry and described a different joint as the first point to show fluid. Which was the source?"])?.title ?? "", /competing/);
  assert.equal(traceOriginComparison(["The screen was wet at startup. It stayed wet without a wipe. What does that establish about the cycle?"]), undefined);
  assert.match(traceOriginComparison(["Residue collected at the low point. Nobody recorded the onset. Where was the leak?"])?.title ?? "", /unobserved/);
});

test("an absent record is different from a recorded absence", () => {
  assert.match(coupledChangeComparison(["The bracket and insert were adjusted together. The outcome was missing from the record. What did that establish?"])?.title ?? "", /lacks/);
  assert.equal(coupledChangeComparison(["The bracket and insert were adjusted together. The noise was not gone. Which change fixed it?"]), undefined);
});

test("an objective-only question can use the immediately preceding intervention record", async () => {
  const report = "The mechanism still rattled after the guide was adjusted. After the second adjustment the mechanism was quiet under the same load.";
  const ask = "What is established about the matched symptom and the last change alone?";
  const evidence = report.replace("the second adjustment", "the bracket was tightened");
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry([evidence, ask], audience);
    assert.equal(trial.guidance.diagnosticComparison, "COUPLED_CHANGES");
    const unrelated = await prepareSharedInquiry([evidence, "New topic: what does this establish about the last change alone?"], audience);
    assert.equal(unrelated.guidance.diagnosticComparison, undefined);
  }
});

test("staged outcomes distinguish absence from partial improvement", () => {
  const compare = (status: string) => coupledChangeComparison([
    "The rail was cleaned. The noise persisted. The catch was adjusted. The noise " + status + " under the same load. Which change was responsible?",
  ])?.detail ?? "";
  assert.match(compare("was absent"), /absent/);
  assert.match(compare("improved"), /improved/);
  assert.doesNotMatch(compare("improved"), /absent/);
});
