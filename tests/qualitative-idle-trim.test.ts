import assert from "node:assert/strict";
import test from "node:test";
import { qualitativeIdleTrimInquiry } from "../modules/mechanic-intelligence/domain/fuel-trim-operating-points";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("both audiences distinguish a trim trend from observed leakage", () => {
  const inquiry = "Positive trim at idle drops after warmup. Fuel trim normalizes at higher engine speed. Could unmetered air explain it?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const answer of [owner.detail, shop.result.explanation]) {
    assert.match(answer, /smoke-test/);
    assert.match(answer, /alone cannot confirm/);
  }
});

test("negated, hypothetical and contrary trends do not support this finding", () => {
  for (const observation of ["If lean at idle and trim improves at higher rpm", "Lean at idle and trim does not improve at higher rpm", "Lean at idle and trim worsens at raised rpm"]) {
    assert.equal(qualitativeIdleTrimInquiry(observation + ". Is a vacuum leak confirmed?"), undefined);
  }
});
