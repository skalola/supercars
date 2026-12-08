import test from "node:test";
import assert from "node:assert/strict";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { intakeClosingExplanation } from "../modules/mechanic-intelligence/domain/valve-motion-guidance";

test("both mechanic paths explain charge trapping for a delayed valve event", () => {
  const inquiry = "What happens to cylinder pressure during cranking if the inlet valve stays open as the piston rises?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const detail of [owner.detail, shop.result.explanation]) {
    assert.match(detail, /less piston travel/);
    assert.match(detail, /static sealing test/);
  }
  assert.match(owner.sources[0].href, /compcams/);
});
test("a timing principle cannot supply a numerical pressure or diagnose an unspecified event", () => {
  assert.equal(intakeClosingExplanation("How much cranking pressure will I lose if the intake valve closes late?"), undefined);
  assert.equal(intakeClosingExplanation("Why is cranking pressure low when the exhaust valve closes late?"), undefined);
});
