import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("rotor machining depends on material removal and the applicable limit", () => {
  for (const [value, expected] of [[21.7, /cannot restore thickness/], [22, /cannot restore thickness/], [22.4, /required finished thickness/]] as const) {
    const inquiry = (`The rotor is stamped MIN TH 22 mm. My smallest valid reading is ${value} mm. Can resurfacing bring it within its minimum?`);
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result;
    for (const detail of [owner.detail, shop.explanation]) assert.match(detail ?? "", expected);
  }
});
