import assert from "node:assert/strict";
import test from "node:test";
import { candidateComparison } from "../modules/mechanic-intelligence/domain/candidate-comparison";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { probeMechanicAgents } from "../scripts/probe-mechanic-agents";

test("both entries retrieve a physical test while preserving the oil-warning stop instruction", () => {
  const inquiry = "The red oil light flickers at hot idle. Could you distinguish low oil pressure from a faulty pressure sender?";
  const reply = probeMechanicAgents(inquiry);
  for (const answer of [reply.owner, reply.partner]) {
    assert.match(answer.text, /switch off the engine/);
    assert.match(answer.text, /mechanical gauge at hot idle/);
    assert.match(answer.text, /exact engine’s limits/);
  }
  const review = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
  assert.equal(review.providerRequests, 0);
  assert.equal(review.result.disposition, "ANSWERED");
  assert.ok(review.result.sources?.some(s => s.href.includes("nhtsa.gov")));
});

test("wheel and final-drive candidates retrieve the common localization check in either order", () => {
  const facts = "There is a growl at road speed.";
  for (const pair of ["differential or wheel bearing", "wheel bearing or differential"]) {
    const reply = probeMechanicAgents(facts + " How can a shop distinguish between " + pair + "?");
    for (const answer of [reply.owner, reply.partner]) assert.match(answer.text, /localize it across the gearbox, final drive and wheel ends/i);
  }
});

test("candidate mentions do not override a measured or excluded cause, or establish a symptom", () => {
  for (const inquiry of [
    "There is a noise at 45 mph. Which wheel bearing should I order?",
    "If there was a noise at road speed, could I distinguish a wheel bearing from the differential?",
    "The manual car has a hum at road speed. The shop ruled out the final drive. Which wheel bearing?",
    "The red oil light flickers. The mechanical gauge read 6 psi. How do we distinguish low oil pressure from a bad pressure sender?",
    "The red oil light flickers. There is also a hum at road speed. Which one is responsible, the sensor, wheel bearing or final drive?",
  ]) assert.equal(candidateComparison(inquiry), undefined);
});
