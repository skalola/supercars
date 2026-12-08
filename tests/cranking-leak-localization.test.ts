import assert from "node:assert/strict";
import test from "node:test";
import { crankingLeakLocalization } from "../modules/mechanic-intelligence/domain/cylinder-sealing-guidance";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("a cylinder pressure reading cannot identify a leakage path", () => {
  const inquiry = "Cylinder 4 measured 610 kPa on a dry compression test. Can that locate the leak?";
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const answer of [owner.detail, shop.result.explanation]) {
    assert.match(answer, /pressure alone cannot identify/);
    assert.match(answer, /leak-down test/);
    assert.match(answer, /intake, exhaust or crankcase/);
    assert.doesNotMatch(answer, /neighboring cylinder/);
  }
});
test("planned readings, other systems and existing leak-down results retain their existing routing", () => {
  for (const report of [
    "If cylinder 4 measured 82 psi on a cranking test.",
    "Fuel rail pressure measured 82 psi while cranking.",
    "Cylinder 4 measured 82 psi cranking. The leak-down test showed air at the exhaust.",
  ]) assert.equal(crankingLeakLocalization(report + " What test would locate the leak?"), undefined);
});
