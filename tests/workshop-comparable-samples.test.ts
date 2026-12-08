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
  assert.ok(!planChoices([matched]).choices.some(c => c.startsWith("ratio ")));
  assert.ok(planChoices(["Same scan frame: input 1200 rpm and output 400 rpm. What is the measured gear ratio?"]).choices.some(c => c.startsWith("ratio ")));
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

test("instantaneous calculations exclude changes of test conditions between readings", () => {
  for (const transition of ["I lowered the test load.", "The throttle changed.", "Several minutes later,"]) {
    const inquiry = "Input measured 1914 rev/min. " + transition + " Output measured 638 rev/min. What is the actual gear ratio?";
    assert.deepEqual(planChoices([inquiry]).choices, []);
    assert.match(review(inquiry).explanation, /simultaneous|same scan frame/);
  }
  const q = "The circuit draws 800 mA. I adjusted the load. It now has 12 V across it. What electrical power is it using?";
  assert.deepEqual(planChoices([q]).choices, []);
  const past = "The pressure was 200 kPa. I adjusted the load. It is now 240 kPa. What was the difference in kPa?";
  assert.ok(planChoices([past]).choices.some(c => c.startsWith("difference ")));
});

test("a denied or hypothetical transition does not taint a paired sample", () => {
  for (const note of ["I never moved the throttle.", "If I changed the load the current might vary.", "I did not change the load."]) {
    const pair = note + " Same scan frame: input 1650 rpm and output 550 rev/min. What is the measured gear ratio?";
    assert.ok(planChoices([pair]).choices.includes("ratio q0 q1"), note);
  }
  const unverified = "Input was 1650 rpm. Output was 550 rpm. What is the measured ratio?";
  assert.ok(!planChoices([unverified]).choices.some(c => c.startsWith("ratio ")));
  const separateList = "Input was 1650 rpm. A simultaneous scan recorded engine 1400 rpm and output 550 rpm. What is the measured ratio?";
  assert.ok(!planChoices([separateList]).choices.includes("ratio q0 q2"));
  const denied = "Input was 1650 rpm and output was 550 rpm. Both readings were not captured together. What is the measured ratio?";
  assert.ok(!planChoices([denied]).choices.some(c => c.startsWith("ratio ")));
  const newEvent = ["I logged 10500 mV across the heater.", "I raised the load.", "I logged 2 A. What electrical power is it using?"];
  assert.deepEqual(planChoices(newEvent).choices, []);
});
