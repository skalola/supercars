import assert from "node:assert/strict";
import test from "node:test";
import { assessDiagnosticTest, interpretDiagnosticTest } from "../modules/mechanic-intelligence/domain/diagnostic-test-interpretation";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const fan = "While parked we directed a fan through the condenser.";
const outcome = "The outlet air got cooler.";
const ask = "Does that prove the charge is low?";
const inquiry = [fan, outcome, ask].join(" ");

test("owner and shop use the same observed intervention, inference boundary and next check", () => {
  const review = assessDiagnosticTest(inquiry);
  assert.equal(review.status, "SUPPORTED");
  assert.equal(review.change, 0);
  assert.equal(review.response, 1);
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
  assert.match(owner.detail, /fan command with actual fan operation/);
  assert.match(owner.detail, /cannot establish refrigerant charge/);
  assert.equal(shop.result.answer, owner.title);
  assert.equal(shop.result.explanation, owner.detail);
  assert.ok(owner.sources.length);
  assert.equal(shop.providerRequests, 0);
  assert.equal(interpretDiagnosticTest("What does that mean?", fan + " " + outcome)?.title, owner.title);
});

test("pending actions, missing controls, contradictory and earlier results cannot support attribution", () => {
  const status = (...clauses: string[]) => assessDiagnosticTest([...clauses, ask].join(" ")).status;
  assert.equal(status("We plan to direct a fan through the condenser.", outcome), "NO_MATCHING_SYSTEM");
  assert.equal(status(fan), "MISSING_RESPONSE");
  assert.equal(status(outcome, fan), "MISSING_RESPONSE");
  assert.equal(status(fan.replace("While parked ", ""), outcome), "MISSING_CONTROL");
  assert.equal(status(fan, "The outlet air did not get cooler."), "MISSING_RESPONSE");
  assert.equal(status(fan, outcome, "We also added refrigerant."), "CONFLICTING_EVIDENCE");
  assert.equal(status(fan, outcome, "Then the outlet temperature rose."), "CONFLICTING_EVIDENCE");
  assert.equal(status(fan, "The oxygen sensor switched rich.", outcome), "AMBIGUOUS_SYSTEM");
  assert.equal(interpretDiagnosticTest(fan + " " + outcome + " What sensor resistance does the engine manual specify?"), undefined);
});

test("the same comparison requires a known input and a reported response on the sensor", () => {
  const msg = "The lambda sensor indicated lean. Following a known enrichment test, the signal went rich. What does this tell us about the sensor?";
  assert.match(getConsumerGuidance(msg).detail, /weakens the hypothesis/);
  assert.equal(assessDiagnosticTest(msg.replace("the signal went rich", "the commanded mixture went rich")).status, "MISSING_RESPONSE");
});

test("an observed nonresponse and a still-unreported result have distinct outcomes", () => {
  const first = fan + " " + ask;
  assert.equal(getConsumerGuidance(first).testComparisonStatus, "MISSING_RESPONSE");
  const repeated = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: first, followUp: "The vent temperature stayed unchanged." });
  assert.equal(repeated.result.disposition, "ANSWERED");
  assert.match(repeated.result.explanation, /no observed improvement/);
  assert.equal(assessDiagnosticTest(fan + " " + outcome + " The vent temperature stayed unchanged. " + ask).status, "CONFLICTING_EVIDENCE");
  assert.equal(getConsumerGuidance(first, outcome).title, getConsumerGuidance(inquiry).title);
});

test("a negative test history and a different sensor cannot supply a causal link", () => {
  const ask = "What does this show about the sensor?";
  assert.notEqual(assessDiagnosticTest("The oxygen sensor was lean. There was no verified enrichment. The signal went rich. " + ask).status, "SUPPORTED");
  assert.equal(assessDiagnosticTest("The oxygen sensor was lean on bank 1. We performed a known enrichment test on bank 1. The signal went rich on bank 2. " + ask).status, "CONFLICTING_EVIDENCE");
});

test("a change to the independent variable does not imply the observed frequency changed", () => {
  const report = "At the same vehicle speed the frequency stayed the same when I changed gears and engine speed varied. The driveline vibration persists.";
  assert.equal(assessDiagnosticTest(report + " Does this prove the shaft is worn?").status, "SUPPORTED");
  assert.equal(assessDiagnosticTest(report + " The vibration frequency actually changed. Does this prove the shaft is worn?").status, "CONFLICTING_EVIDENCE");
});

test("a proposed comparison cannot establish a completed test outcome", () => {
  const question = "If exchanging the coils would move the miss, have we already confirmed its cause?";
  const prior = "The engine misses at idle.";
  assert.equal(assessDiagnosticTest(prior + " " + question).status, "PROPOSED_TEST");
  assert.notEqual(assessDiagnosticTest(prior + " We swapped the coils and the miss stayed on cylinder 2. " + question).status, "PROPOSED_TEST");
  const review = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: prior + " " + question });
  assert.match(review.result.explanation, /before and after the single change/);
});

test("matched tire pressure cannot authorize a pump test, even after a fuel-system inquiry", async () => {
  const { prepareCognitiveSelection, applyCognitiveSelection } = await import("../modules/mechanic-intelligence/domain/cognitive-investigation");
  const wheel = "The wheel shake persists with tire pressures equal. What should we check?";
  const fuel = "The fuel pressure drops while the pump is running. What should we check?";
  for (const turns of [[wheel], [fuel, wheel]]) {
    const options = prepareCognitiveSelection(turns, [], "SHOP").schema.properties.method.enum;
    assert.ok(!options.includes("delivery"));
    assert.equal(applyCognitiveSelection(turns, {method:"delivery", calculation:"none", contradiction:"none", passage:"none", facts:[]}, []), null);
  }
  assert.ok(prepareCognitiveSelection([fuel], [], "OWNER").schema.properties.method.enum.includes("delivery"));
});

test("a compromised measuring connection invalidates absolute pressure attribution", () => {
  for (const system of ["fuel pressure", "compression", "vacuum"]) {
    const input = `The ${system} gauge adapter leaks. Can this result establish the cause?`;
    assert.equal(assessDiagnosticTest(input).status, "INVALID_TEST_SETUP");
    assert.notEqual(assessDiagnosticTest(input.replace("leaks","might leak")).status, "INVALID_TEST_SETUP");
  }
});
