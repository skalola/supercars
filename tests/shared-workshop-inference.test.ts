import assert from "node:assert/strict";
import test from "node:test";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";
import { commandResponseInquiry } from "../modules/mechanic-intelligence/domain/command-response-inquiry";

test("an apply command alone cannot establish actual engagement", () => {
  const result = commandResponseInquiry("The controller requested shift solenoid apply. Does that confirm clutch engagement?");
  assert.match(result?.detail ?? "", /measured clutch slip/);
  assert.equal(commandResponseInquiry("The transmission controller commands clutch engagement and reports measured slip. Does this confirm engagement?"), undefined);
});

test("a stationary air door does not isolate the actuator", () => {
  const result = commandResponseInquiry("The blend door is commanded open but the door remains stationary. Has the motor failed?");
  assert.match(result?.detail ?? "", /output movement with door movement/);
  assert.equal(commandResponseInquiry("The blend door is commanded open. Has the motor failed?"), undefined);
});

test("rotor spread alone does not authorize replacement", () => {
  const question = "What is the measured spread and does it warrant replacement?";
  const samples = "My rotor thickness readings are 22.06, 22.12 and 22.08 mm";
  assert.equal(engineeringCalculation(samples + " at the same radius. " + question)?.title, "0.06 mm");
  assert.match(engineeringCalculation(samples + " at the same radius. " + question)?.detail ?? "", /specification/);
  assert.notEqual(engineeringCalculation(samples + ". " + question)?.title, "0.06 mm");
});

test("stayed requires a retest result on a cylinder involved in the exchange", () => {
  const sample = "After swapping the coils between cylinders 8 and 6 the misfire stayed on cylinder ";
  assert.match(engineeringCalculation(sample + "6. What can we conclude?")?.title ?? "", /stayed with the original/);
  assert.doesNotMatch(engineeringCalculation(sample + "2. What can we conclude?")?.title ?? "", /stayed with the original/);
});

test("a substitution cannot clear a component when the retest changes operating load", () => {
  const report = "The injectors were swapped. The repeat test took place at idle instead of full load. Can we rule out the injectors?";
  assert.equal(engineeringCalculation(report)?.testComparisonStatus, "INCOMPARABLE");
  assert.notEqual(engineeringCalculation(report.replace("at idle", "at full load"))?.testComparisonStatus, "INCOMPARABLE");
});

test("a measurement at one operating point cannot establish delivery at another", () => {
  for (const [observed, requested] of [["idle","acceleration"],["cruise","cranking"]]) {
    const inquiry = `Fuel pressure matched the specification at ${observed}. Is delivery during ${requested} established?`;
    assert.equal(engineeringCalculation(inquiry)?.testComparisonStatus, "INCOMPARABLE");
    assert.notEqual(engineeringCalculation(inquiry.replace(requested, observed))?.testComparisonStatus, "INCOMPARABLE");
  }
});
