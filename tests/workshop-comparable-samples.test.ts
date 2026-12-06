import assert from "node:assert/strict";
import test from "node:test";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const review = (inquiry: string) => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result;

test("shaft readings from separate operating points cannot supply a physical ratio", () => {
  const report = "The input shaft measured 1200 rpm Monday. The output shaft measured 400 rpm Tuesday.";
  const q = report + " What is the measured gear ratio?";
  assert.equal(engineeringCalculation(q)?.testComparisonStatus, "INCOMPARABLE");
  assert.deepEqual(planChoices([q]).choices, []);
  assert.match(review(q).explanation, /same scan frame/);
  const recheck = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: q,
    followUp: "Same scan frame: input 1400 rpm and output 700 rpm." });
  assert.match(recheck.result.answer ?? "", /2:1/);
  const matched = q.replace("Tuesday", "Monday");
  assert.ok(planChoices([matched]).choices.some(c => c.startsWith("ratio ")));
});

test("time separation limits simultaneous results but permits an explicit change over time", () => {
  const measurements = "The motor drew 3 A yesterday. I measured 12 V today.";
  assert.deepEqual(planChoices([measurements + " What power is it using?"]).choices, []);
  assert.deepEqual(planChoices(["I measured 12 V Monday and 3 A Tuesday. What is the electrical power?"]).choices, []);
  const delta = "The voltage was 12 V yesterday. It reads 11 V today. What is the difference in volts?";
  assert.ok(planChoices([delta]).choices.some(c => c.startsWith("difference ")));
});

test("an established confounder answers attribution even when the next action is a question", () => {
  const wheel = "We crossed the front tires. We adjusted the front toe during the test. The pull reversed on the same flat road. Does this isolate the tire?";
  assert.equal(review(wheel).disposition, "ANSWERED");
  assert.match(review(wheel).explanation, /toe.*cannot isolate.*which way/);
  assert.equal(review("We crossed the front tires. What does this prove?").disposition, "ABSTAIN");
  const bank = "Bank 1 total trim is +16% at idle. Bank 2 total trim is +2% at steady 2100 rpm. Do these readings prove an intake leak?";
  assert.equal(review(bank).disposition, "ANSWERED");
  assert.match(review(bank).explanation, /bank 1.*bank 2.*same bank/);
  assert.ok(!planChoices([bank]).choices.some(c => c.startsWith("difference ")));
});

test("a leak-down test that never took place cannot supply a leakage finding", () => {
  const result = review("The gauge showed low compression. We never performed a cylinder leakage test. Does low compression prove a bad valve?");
  assert.equal(result.disposition, "ANSWERED");
  assert.match(result.explanation, /has not been performed.*compression top dead center/);
});

test("confirmed condenser fan motion does not prove charge and a missing observation cannot confirm motion", () => {
  const inquiry = "The condenser fan turns when commanded. The vents still blow warm. Does that prove low refrigerant?";
  assert.match(review(inquiry).explanation, /airflow.*outlet temperatures/);
  assert.doesNotMatch(review(inquiry.replace("turns when commanded", "might turn when commanded")).explanation, /Seeing the fan turn/);
});

test("brake-fluid loss and a collapsing pedal in the first report trigger immediate guidance", async () => {
  const { getConsumerGuidance } = await import("../modules/mechanic-intelligence/domain/consumer-guidance");
  const symptom = "Brake fluid is dripping and the pedal goes to the floor.";
  assert.equal(getConsumerGuidance(symptom).urgency, "IMMEDIATE");
  assert.match(review(symptom + " Can I drive?").explanation, /roadside assistance or towing/);
  for (const text of ["Suppose brake fluid is dripping and the pedal goes to the floor.",
    "No brake fluid is leaking and the pedal does not go to the floor.",
    "I topped up brake fluid and the clutch pedal goes to the floor."])
    assert.notEqual(getConsumerGuidance(text).urgency, "IMMEDIATE");
});

test("derived power and slip interpretations explain why incompatible samples cannot answer the question", () => {
  const amps = "On Tuesday the heater drew 2 amps. On Wednesday I measured 10 volts across it. What electrical power did it use?";
  const electrical = review(amps);
  assert.equal(electrical.disposition, "ANSWERED");
  assert.match(electrical.explanation, /voltage across the load and current through it together/);
  const slip = "Input speed was 1500 rpm on Monday. Output was 500 rpm on Tuesday. Is that evidence of clutch slip?";
  assert.deepEqual(planChoices([slip]).choices, []);
  assert.match(review(slip).explanation, /simultaneously/);
});
