import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function results(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

function check(inquiry: string, expected: string, followUp?: string) {
  const { owner, shop } = results(inquiry, followUp);
  assert.equal(owner.title, expected, inquiry);
  assert.equal(shop.answer, expected, inquiry);
}

test("toe uses the convention for opposite wheels on the requested axle", () => {
  const toe = "RF -0.07°, LF +0.02°. What's the front total toe?";
  check("Positive means toe-in. " + toe, "0.05 degrees toe-out");
  check("Negative means toe-in. " + toe, "0.05 degrees toe-in");
  check("Positive means toe-out. RR -0.08 degrees and LR +0.08 degrees. What is total rear toe?", "0 degrees total toe");
  assert.ok(results(toe).owner.question);
  check(toe, "0.05 degrees toe-in", "Positive means toe-out.");
  for (const prompt of [toe.replace("LF", "RR"), toe.replace("LF", "FR"), toe.replace("front total", "rear total"),
    toe.replace("+0.02°", "+0.02 mm"), toe.replace("LF", "yesterday LF"), toe.replace("LF", "LF camber")]) {
    assert.equal(results("Positive means toe-in. " + prompt).shop.answer, null);
  }
});

test("a signed fuel channel follows the supplied display convention", () => {
  const trim = "STFT reads -8%. Is the controller adding or removing fuel?";
  check("Positive trim means adding fuel. " + trim, "Removing fuel");
  check("Negative correction means fuel added. " + trim, "Adding fuel");
  check("Negative correction means fuel removed. LTFT reads +4%. What does this mean?", "Adding fuel");
  check("Positive means removing fuel. LTFT reads 0%. What does this mean?", "No fuel correction");
  check(trim, "Removing fuel", "Positive means adding fuel.");
  for (const f of ["Positive means toe-in.", "Maybe positive means adding fuel.", "On another car positive means adding fuel."]) {
    assert.equal(results(trim, f).shop.answer, null);
  }
  for (const prompt of [trim.replace("STFT reads", "STFT might read"), trim.replace("8%", "8 mV"),
    trim.replace("8%.", "8%. LTFT reads +6%."), trim.replace("Is the controller adding or removing fuel?", "Which injector should I replace?")]) {
    assert.equal(results("Positive means adding fuel. " + prompt).shop.answer, null);
  }
});

test("shop and owner interpret the same supplied range and scope a revised observation", () => {
  check("The backlash reference supplied for a gearset is 0.1 to 0.2 mm. The reading is 0.2 mm. Is it within range?", "Measured backlash is within the supplied limit");
  const flow = "The steering flow minimum is 10 L/min under the specified load. My gauge reads 6 L/min at idle. What is the shortfall?";
  const missing = results(flow);
  assert.equal(missing.shop.disposition, "ABSTAIN");
  assert.ok(missing.owner.question);
  check(flow, "1 L/min", "My gauge reads 9 L/min under that load.");
  for (const followUp of ["My gauge reads 9 mm under that load.", "My gauge reads 9 L/min at idle.", "Our other pump reads 9 L/min under that load."]) {
    assert.equal(results(flow, followUp).shop.answer, null);
  }
});
