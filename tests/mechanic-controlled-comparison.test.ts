import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function check(inquiry: string, answer: string | null, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  assert.equal(shop.result.answer, answer, inquiry);
  if (answer) assert.equal(owner.title, answer);
  else assert.ok(owner.question);
  return owner;
}

const exchange = "Cylinder 2 was misfiring. We swapped coils between cylinders 2 and 4.";
const spec = "My PCM requires at least 10 V during cranking.";
const ask = "What should we check next?";

test("tracks cylinder identity through a swap and an explicitly reproduced misfire", () => {
  const inquiry = exchange + " What does this show?";
  check(inquiry, null);
  check(inquiry, "The misfire followed the coil", "On retest cylinder 4 misfired.");
  check(inquiry, "The misfire stayed with the original cylinder", "On retest cylinder 2 misfired.");
  check(exchange + " The symptom did not recur. What can we conclude?", null);
  check(exchange + " On retest cylinder 6 misfired. What can we conclude?", null);
});

test("keeps co-moved parts together and tracks a reversed exchange", () => {
  const inquiry = "Cylinder five was misfiring. I exchanged the coils and plugs between cylinders eight and five. During the same test, cylinder eight misfired. What can we conclude?";
  assert.match(check(inquiry, "The misfire moved with the exchanged parts").detail, /cannot separate/);
  check(inquiry.replace("coils and plugs", "spark plugs"), "The misfire followed the plug");
});

test("separates controller loss, source sag and a controller reading at its minimum", () => {
  const inquiry = spec + " During the same crank, the battery posts measured 10.5 V and the PCM read 9 V. " + ask;
  assert.match(check(inquiry, "Loss along the controller supply or return").detail, /1.5 V/);
  check(inquiry.replace("10.5 V", "9.5 V"), "Check the source voltage under cranking load");
  check(inquiry.replace("9 V", "10 V"), "The controller met its stated minimum");
  check(inquiry.replace("PCM read", "ECM read"), null);
});

test("requires the same loaded capture and accepts an explicitly linked missing reading", () => {
  const inquiry = spec + " The PCM read 9 V during cranking. The battery posts measured 11 V at rest. " + ask;
  check(inquiry, null);
  check(inquiry, "Loss along the controller supply or return", "In that same cranking capture, the battery posts measured 10.5 V.");
  const separate = inquiry.replace("at rest", "during cranking");
  check(separate, null);
  check(separate, "Loss along the controller supply or return", "Both readings were taken together during the same cranking attempt.");
});
