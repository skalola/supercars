import assert from "node:assert/strict";
import test from "node:test";
import { rotorMachiningScope } from "../modules/mechanic-intelligence/domain/workshop-measured-limits";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("both agents require applicable resurfacing evidence for the fitted component", () => {
  const inquiry = "The rear brake disc has a discard limit of 9 mm. Can I resurface the front disc of unknown identity using that limit?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const text of [owner.detail, shop.result.explanation]) {
    assert.match(text, /Identify the fitted front rotor/);
    assert.match(text, /finished thickness/);
  }
});
test("preserves same-component service and separate measurement questions", () => {
  const report = "The left rotor has a documented minimum thickness.";
  assert.equal(rotorMachiningScope(report, "Can the left rotor be machined?"), undefined);
  assert.equal(rotorMachiningScope(report, "What is the thickness variation on the unknown right rotor?"), undefined);
});
