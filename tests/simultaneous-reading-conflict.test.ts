import assert from "node:assert/strict";
import test from "node:test";
import { evaluateMechanicReasoningTrial } from "../lib/mechanic-assistant/evaluate-provider-trial";
import { prepareVehicleReasoning } from "../modules/intelligence-orchestration/application/reason-about-vehicle";
import { MECHANIC_GENERAL_PROFILES } from "../modules/mechanic-intelligence/domain/assistant-profiles";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { simultaneousReadingConflict } from "../modules/mechanic-intelligence/domain/simultaneous-reading-conflict";

const reports = [
  "The same hydraulic pressure sensor reads 120 psi and 42 psi at the same timestamp. Which value justifies a repair?",
  "The same battery voltage channel shows both 12 V and 3 V at the same instant. Which value establishes the fault?",
];
for (const report of reports) {
  for (const audience of ["CONSUMER", "SERVICE_SHOP"] as const) {
    test(audience + " " + report, async () => {
      const trial = prepareVehicleReasoning([report], {
        profile: MECHANIC_GENERAL_PROFILES[audience], intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"],
      }, [], new Date(), true);
      const result = await evaluateMechanicReasoningTrial(trial, { reserve: async () => assert.fail("unexpected provider call") });
      assert.match(result.guidance.detail, /Verify the channel/);
    });
  }
  test("Shop fallback " + report, () => {
    const response = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry:report});
    assert.equal(response.result.disposition, "ABSTAIN");
    assert.match(response.result.explanation, /independent reading/);
  });
}
test("preserves equivalent reports, separate channels and sequential samples", () => {
  for (const report of [
    "The same voltage sensor reads 3 V and 6 V but not at the same instant.",
    "The same temperature sensor shows 68 °F and 20 °C at the same instant.",
    "The left sensor reads 2 V and the right sensor reads 4 V at the same instant.",
    "The same pressure sensor reads 3 psi and 6 psi at different times.",
  ]) assert.equal(simultaneousReadingConflict(report), undefined);
});
