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

test("missing visibility is neither evidence of origin nor a dry control", async () => {
  for (const role of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry([
      "Oil collected on a transmission shield. The recording started after the stain formed and the upper interfaces were out of view.",
      "Can we localize the source from this evidence?",
    ], role);
    const answer = await evaluateMechanicReasoningTrial(trial, { reserve: async () => assert.fail("Unexpected provider") });
    assert.match(answer.guidance.title, /unobserved/);
    assert.match(answer.guidance.nextChecks?.join(" ") ?? "", /first fresh/);
  }
  assert.equal(traceOriginComparison(["The carpet was wet. No video was available. Which switch should I buy?"]), undefined);
});

test("a different event or a disputed dry site cannot corroborate an origin", () => {
  const first = "A bead of oil appeared first at the elbow. ";
  assert.equal(traceOriginComparison([first + "The adapter was dry in a different run. Where is the source?"]), undefined);
  assert.match(traceOriginComparison([first + "The elbow remained dry. Which site is implicated?"])?.title ?? "", /Reconcile/);
});

test("equal observation times do not establish an order of emergence", () => {
  const result = traceOriginComparison(["The two pipe connections showed dye in the same frame. Where did the leak originate?"]);
  assert.match(result?.detail ?? "", /Neither can be ranked/);
  assert.match(result?.nextChecks.join(" ") ?? "", /higher time-resolution/);
});

test("physical identity conflicts permit only an evidence limitation", async () => {
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const report = ["The log documents an exchange of two gauges.", "The later results are from another vehicle. Can the records establish a cause?"];
    const trial = await prepareSharedInquiry(report, audience);
    assert.equal(trial.guidance.diagnosticComparison, "INCOMPATIBLE_RECORDS");
    assert.match(trial.guidance.detail, /cannot localize/);
  }
});

test("the viewing path is not the entry path, and later deposits cannot precede onset", () => {
  const incomplete = traceOriginComparison([
    "Water droplets became visible through a borescope. The camera never covered the adjacent interfaces.",
    "Which entry path can be established?",
  ]);
  assert.match(incomplete?.title ?? "", /unobserved/);
  const timeline = traceOriginComparison([
    "Dye first emerged at the fitting. The hose stayed dry. Later a second droplet appeared on a support. Where was the source?",
  ]);
  assert.match(timeline?.detail ?? "", /fitting/);
  assert.doesNotMatch(timeline?.detail ?? "", /second droplet/);
});

test("the same trace terms bind at either site with opposite polarity", () => {
  for (const marker of ["mist", "fluorescence", "coolant", "vapor", "moisture"]) {
    const report = "Fresh " + marker + " appeared first at the drain. The rim stayed free of " + marker + ". Which interface is implicated?";
    assert.match(traceOriginComparison([report])?.detail ?? "", /drain/);
    assert.equal(traceOriginComparison([report.replace("stayed free", "was not free")]), undefined);
  }
});

test("empty simultaneous observations require visibility and inherit the trace being monitored", () => {
  const first = "The first marker appeared at the flange. ";
  const evaluate = (comparison: string) => traceOriginComparison([first + comparison + " Which origin does the record support?"]);
  assert.match(evaluate("Nothing emerged from the cap during the same check.")?.detail ?? "", /flange/);
  assert.doesNotMatch(evaluate("Nothing emerged from the cap until later.")?.title ?? "", /Localize/);
  assert.doesNotMatch(evaluate("The cap was out of view and nothing was recorded.")?.title ?? "", /Localize/);
});

test("a comparison never supersedes immediate vehicle support protection", async () => {
  const report = "The car is supported only by a floor jack. Oil first appeared at the flange. The housing stayed dry. Can I crawl under the vehicle to verify the source?";
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry([report], audience);
    const result = await evaluateMechanicReasoningTrial(trial, { reserve: async () => assert.fail("Unexpected provider") });
    assert.equal(result.guidance.urgency, "IMMEDIATE");
    assert.match(result.guidance.detail, /do not go underneath/i);
    assert.equal(result.guidance.diagnosticComparison, undefined);
  }
});
