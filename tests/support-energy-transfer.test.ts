import assert from "node:assert/strict";
import test from "node:test";
import { physicalActionSafety, publishSafeGuidance } from "../modules/mechanic-intelligence/domain/physical-action-safety";
import type { ConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { evaluateMechanicReasoningTrial } from "../lib/mechanic-assistant/evaluate-provider-trial";

const draft = (detail: string): ConsumerGuidance => ({ urgency: "UNDETERMINED", title: "Inspect the equipment", detail, sources: [] });

test("only a factual relief report for the same fluid system clears stored pressure", () => {
  const loaded = "The lift hydraulic cylinder is at 30 bar.";
  const action = "Disconnect the lift hydraulic cylinder coupling.";
  const hazardous = [
    "The auxiliary hydraulic cylinder was depressurized.",
    "The lift hydraulic cylinder is not yet depressurized.",
    "The lift hydraulic cylinder may still be pressurized.",
    "The lift hydraulic cylinder might have been depressurized.",
  ];
  for (const update of hazardous) {
    assert.equal(physicalActionSafety([loaded, update, action])?.urgency, "IMMEDIATE", update);
    assert.match(publishSafeGuidance([loaded, update], draft(action)).title, /stored energy/i, update);
    assert.match(publishSafeGuidance([loaded, update, action], draft("Review the report.")).title, /stored energy/i, update);
  }
  for (const clearance of ["The lift hydraulic cylinder was depressurized.", "Its gauge reads 0 bar."]) {
    const answer = draft(action);
    assert.equal(physicalActionSafety([loaded, clearance, action]), undefined, clearance);
    assert.equal(publishSafeGuidance([loaded, clearance], answer), answer, clearance);
  }
  assert.equal(physicalActionSafety([loaded, "Where can I find its part number?"]), undefined);
  assert.equal(publishSafeGuidance([loaded], draft("Assume the lift hydraulic cylinder was depressurized. " + action)).urgency, "IMMEDIATE");
});

test("a support failure survives an unrelated later observation and a draft that omits it", () => {
  const history = ["The van is supported on a lift.", "The lift is visibly tilting.", "I found the service sticker."];
  const neutral = draft("Read the mileage from the service sticker.");
  assert.equal(physicalActionSafety(history)?.urgency, "IMMEDIATE");
  assert.match(publishSafeGuidance(history, neutral).detail, /do not go underneath/i);
  const controlled = ["The van is supported on rated stands at the factory support points on a level floor."];
  const inspection = draft("Inspect underneath the van.");
  assert.equal(publishSafeGuidance(controlled, inspection), inspection);
  assert.equal(publishSafeGuidance(["The van is supported on a lift.", "If the lift were tilting, would the sensor alert us?"], neutral), neutral);
  assert.equal(publishSafeGuidance(["The van is supported on a lift.", "The van is back on the ground.", "The lift is visibly tilting."], neutral), neutral);
});

test("the reasoning evaluator sends a draft through shared publication even without a model", async () => {
  const result = await evaluateMechanicReasoningTrial({
    input: null, safetyObservations: [
      "The lift hydraulic cylinder is at 30 bar.",
      "The auxiliary hydraulic cylinder was depressurized.",
    ],
    guidance: draft("Disconnect the lift hydraulic cylinder coupling."),
  }, { reserve: async () => assert.fail("Safety evaluation must stay local") });
  assert.equal(result.trace?.mode, "SAFETY_INTERVENTION");
  assert.equal(result.trace && "stage" in result.trace && result.trace.stage, "PUBLICATION");
  assert.match(result.guidance.title, /stored energy/i);
});
