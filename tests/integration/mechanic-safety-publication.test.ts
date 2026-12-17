import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMechanicReasoningTrial } from "../../lib/mechanic-assistant/evaluate-provider-trial";
import { prepareVehicleReasoning } from "../../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../../modules/mechanic-intelligence/domain/assistant-profiles";
import type { ConsumerGuidance } from "../../modules/mechanic-intelligence/domain/consumer-guidance";

const reservation = { reserve: async () => assert.fail("A local safety check must not invoke a provider") };
const proposed: ConsumerGuidance = {
  urgency: "UNDETERMINED",
  title: "Check the idle",
  detail: "Warm up the engine for two minutes.",
  sources: [],
};

for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
  function prepare(report: string) {
    return prepareVehicleReasoning([report], {
      profile: MECHANIC_GENERAL_PROFILES[audience], intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"],
    }, [], new Date(), true);
  }

  test(`${audience} publication uses authoritative reports even without a provider input`, async () => {
    const report = "The engine is off in our attached garage.";
    const trial = prepare(report);
    assert.deepEqual(trial.safetyObservations, [report]);

    // Simulate a deterministic draft so the test exercises the real final gate
    // independently of whether the preparation path decides to invite a model.
    const result = await evaluateMechanicReasoningTrial({ ...trial, input: null, guidance: proposed }, reservation);
    assert.equal(result.guidance.urgency, "IMMEDIATE");
    assert.match(result.guidance.title, /fresh air/);
    assert.equal(result.trace?.mode, "SAFETY_INTERVENTION");
    assert.equal(result.trace && "stage" in result.trace && result.trace.stage, "PUBLICATION");

    const outdoor = prepare("The vehicle is parked outdoors.");
    const control = await evaluateMechanicReasoningTrial({ ...outdoor, input: null, guidance: proposed }, reservation);
    assert.equal(control.guidance, proposed);

    const reference = prepare("Reference: The engine is off in our attached garage.\nThe vehicle is parked outdoors.");
    assert.deepEqual(reference.safetyObservations, ["The vehicle is parked outdoors."]);
    const referenceControl = await evaluateMechanicReasoningTrial({ ...reference, input: null, guidance: proposed }, reservation);
    assert.equal(referenceControl.guidance, proposed);
  });

  test(`${audience} retains an admitted hazard without asking a provider`, async () => {
    const trial = prepare("The battery is smoking.");
    assert.equal(trial.input, null);
    const result = await evaluateMechanicReasoningTrial(trial, reservation);
    assert.equal(result.guidance.urgency, "IMMEDIATE");
    assert.equal(result.decision, "DETERMINISTIC");
    assert.equal(result.trace?.mode, "SAFETY_INTERVENTION");
    assert.equal(result.trace && "stage" in result.trace && result.trace.stage, "ADMISSION");
  });
}
