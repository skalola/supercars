import assert from "node:assert/strict";
import test from "node:test";
import { unmatchedOperatingPoint } from "../modules/mechanic-intelligence/domain/measurement-sample";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const question = "Which individual component does this isolate?";
test("owner and shop preserve the limits of a joint intervention", () => {
  for (const report of [
    "Both the wheel assembly and its spacer were moved together to the opposite corner. The vibration followed them.",
    "The ignition coil and the plug boot were swapped together. The misfire followed the pair.",
  ]) {
    const inquiry = report + " " + question;
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
    for (const text of [owner.detail, shop.result.explanation]) {
      assert.match(text, /Neither item is isolated/);
      assert.match(text, /one item at a time/);
    }
  }
});

test("joint attribution requires a completed move followed by an observed symptom", () => {
  for (const report of [
    "If the coil and plug were moved together, the misfire might follow them.",
    "The coil and plug were moved together. The misfire did not follow them.",
    "The misfire followed them. The coil and plug were moved together.",
    "The coil and plug were moved together. Later the coil was tested separately. The misfire followed the pair.",
  ]) assert.equal(unmatchedOperatingPoint(report, question), undefined);
});
