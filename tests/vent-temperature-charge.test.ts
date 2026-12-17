import assert from "node:assert/strict";
import test from "node:test";
import { ventTemperatureChargeInquiry } from "../modules/mechanic-intelligence/domain/refrigerant-charge-review";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("owner and shop separate outlet temperature from measured refrigerant mass", () => {
  const inquiry = "The dash vent reads 48 °F. Can that confirm the amount of refrigerant?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const answer of [owner.detail,shop.result.explanation]) {
    assert.match(answer,/complete recovery/);
    assert.match(answer,/specified charge mass/);
  }
});
test("leaves performance, hypothetical observations and recovery measurements to their own paths", () => {
  for (const inquiry of ["The center vent reads 8 °C. Does it meet the cooling performance chart?",
    "If the center vent reads 8 °C, can it verify refrigerant charge?",
    "The center vent reads 8 °C. The machine recovered 320 grams. Can that confirm refrigerant charge?"])
    assert.equal(ventTemperatureChargeInquiry(inquiry),undefined);
});
