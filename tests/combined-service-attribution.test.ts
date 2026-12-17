import assert from "node:assert/strict";
import test from "node:test";
import { unmatchedOperatingPoint } from "../modules/mechanic-intelligence/domain/measurement-sample";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const report = "The noise stopped after the belt was replaced and the tensioner was adjusted at the same appointment";
const question = "Which service fixed the noise?";
test("owner and shop distinguish a joint outcome from an isolated intervention", () => {
  const inquiry = report + ". " + question;
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry});
  for (const text of [owner.detail,shop.result.explanation]) assert.match(text,/after the first change and before the second/);
});
test("preserves intermediate evidence and rejects proposed or unperformed work", () => {
  for (const text of [report + ". The noise had already stopped between the services",
    report.replace("was replaced","was inspected"), "If " + report,
    report.replace("was adjusted","was not adjusted")]) {
    assert.equal(unmatchedOperatingPoint(text,question),undefined);
  }
});
