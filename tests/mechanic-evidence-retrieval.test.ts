import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { suppliedMeasurementRange } from "../modules/mechanic-intelligence/domain/supplied-measurement-range";

test("uses supplied criteria on unfamiliar measurements and preserves direction at the boundary", () => {
  const prompts = [
    ["The steering pump flow minimum is 12 L/min. My gauge reads 9.25 L/min. What is the shortfall?", "2.75 L/min"],
    ["The vent temperature range is -8 to -3 degrees C. The outlet is -3 degrees C. Is it within the range?", "within the supplied limit"],
    ["The backlash range is 0.20 to 0.35 mm. My reading is 0.12 mm. How far below the minimum is it?", "0.08 mm"],
    ["The drum inside diameter maximum is 199 mm. My diameter is 198 mm. How far above the maximum is it?", "within the supplied limit"],
  ];
  for (const [message, expected] of prompts) {
    const reply = getConsumerGuidance(message);
    assert.ok(reply.title.includes(expected), reply.title);
    assert.equal(reply.showParts, undefined);
  }
});

test("declines comparisons when units, load, endpoints or reported measurements do not match", () => {
  const ref = "The steering flow minimum is 9 L/min under the specified load.";
  for (const sample of ["The gauge reads 6 psi under that load",
    "The gauge might read 6 L/min under that load",
    "The gauge reads 6 L/min under that load. The actual flow was 11 L/min"]) {
    assert.equal(suppliedMeasurementRange(ref + " " + sample + ". What is the shortfall?"), undefined);
  }
  for (const reading of ["My gauge reads 6 L/min", "My gauge reads 6 L/min at idle"]) {
    const clarification = suppliedMeasurementRange(ref + " " + reading + ". What is the shortfall?");
    assert.match(clarification?.question ?? "", /steering flow reading under the conditions specified/);
    assert.doesNotMatch(clarification?.detail ?? "", /3 L\/min/);
  }
  assert.equal(suppliedMeasurementRange("The vent temperature range is 9 to 3 degrees C. The outlet is 6 degrees C. Is it within the range?"), undefined);
  assert.equal(suppliedMeasurementRange("The drum outside diameter maximum is 9 mm. The inside diameter is 6 mm. Is it within the range?"), undefined);
  assert.equal(suppliedMeasurementRange("The backlash range is 1 to 3 mm. The reading is 4 mm. How much would a repair cost?"), undefined);
});

test("retrieves OBD record meanings without a fault code and leaves component diagnosis open", () => {
  const snapshot = getConsumerGuidance("What does a freeze frame capture?");
  assert.match(snapshot.detail, /conditions.*when the fault was logged/);
  assert.ok(snapshot.sources[0].href.includes("epa.gov"));
  const readiness = getConsumerGuidance("My EVAP monitor reads not ready after a reset. Does that mean it failed?");
  assert.match(readiness.detail, /cannot establish whether the component passed or failed/);
  assert.equal(readiness.question, undefined);
  assert.notEqual(getConsumerGuidance("My EVAP monitor was complete. Does that mean it failed?").title, readiness.title);
});

test("a matched-load follow-up resolves locally for the owner and shop reasoning profiles", () => {
  const report = "The steering flow minimum is 13 L/min under the specified load. My gauge reads 8 L/min at idle. What is the shortfall?";
  for (const profile of [MECHANIC_GENERAL_PROFILES.CONSUMER, MECHANIC_GENERAL_PROFILES.SERVICE_SHOP]) {
    const context = { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
    const ask = prepareVehicleReasoning([report], context);
    assert.ok(ask.guidance.question);
    assert.equal(ask.input, null);
    const result = prepareVehicleReasoning([report, "My gauge reads 12 L/min under the same load."], context);
    assert.equal(result.guidance.title, "1 L/min");
    assert.equal(result.input, null);
  }
});
