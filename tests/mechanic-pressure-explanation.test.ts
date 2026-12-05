import assert from "node:assert/strict";
import { test } from "node:test";
import cases from "../examples/mechanic-training/line-pressure-explanation-v1.json";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { explainVerifiedPressure, pressureRationales } from "../modules/mechanic-intelligence/application/explain-line-pressure";

const expected = ["actualMeasurement", "comparisonReference", "comparableConditions", "acceptanceLimits", "localAcceptance",
  "localDeviation", "localDeviation", "flowEvidence"] as const;

test("only the rationale supported by the verified pressure decision can add a sentence", () => {
  for (const [index, item] of cases.entries()) {
    const verified = replayMechanicConversation([item.inquiry], {})!.guidance;
    assert.equal(verified.nextTest, item.action);
    const roleText = (r?: { value: number; unit: string }) => r ? r.value + " " + r.unit : null;
    assert.equal(roleText(verified.pressureReadings?.command), item.command);
    assert.equal(roleText(verified.pressureReadings?.gauge), item.gauge);
    for (const [rationale, sentence] of Object.entries(pressureRationales)) {
      const result = explainVerifiedPressure(verified, { rationale });
      assert.equal(result.accepted, rationale === expected[index], item.id);
      if (result.accepted) assert.deepEqual(result.guidance, { ...verified, detail: verified.detail + " " + sentence });
      else assert.equal(result.guidance, verified);
    }
  }
});

test("incomplete output, free prose and attempts to rewrite a verified field retain the service response", () => {
  const verified = replayMechanicConversation([cases[0].inquiry], {})!.guidance;
  const rationale = "actualMeasurement";
  for (const candidate of [undefined, null, {}, { rationale: "unknown" }, { rationale, explanation: "The pump failed." },
    { rationale, gauge: "520 kPa" }, { rationale, action: "VERIFY_HYDRAULIC_CONTROL" }, "The pressure met the spec."]) {
    assert.deepEqual(explainVerifiedPressure(verified, candidate), { accepted: false, guidance: verified });
  }
  for (const outside of [{ ...verified, urgency: "IMMEDIATE" as const }, { ...verified, nextTest: undefined },
    { ...verified, pressureReadings: undefined }]) {
    assert.equal(explainVerifiedPressure(outside, { rationale }).guidance, outside);
  }
});
