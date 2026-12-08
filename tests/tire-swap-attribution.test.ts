import assert from "node:assert/strict";
import test from "node:test";
import { frontTireExchange } from "../modules/mechanic-intelligence/domain/front-tire-exchange";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("both agents bound individual tire attribution when road conditions are unknown", () => {
  const inquiry = "The pull switched sides after swapping the front wheels side-to-side. Which tire does this implicate?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result;
  for (const detail of [owner.detail, shop.explanation]) {
    assert.match(detail, /both assemblies moved/);
    assert.match(detail, /one at a time/);
  }
});
test("unspecified rotation and prospective swaps do not establish a completed crossover", () => {
  for (const text of ["after rotating the tires, the steering pull reversed", "if we swap the front tires side-to-side, the pull might reverse"]) {
    assert.equal(frontTireExchange([text]), undefined);
  }
});
