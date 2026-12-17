import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(owner.title, shop.result.answer);
  return { owner, ...shop.result };
}

const paths = "Under load, the TCM feed dropped 200 mV (max 0.2 V) and ground drop 0.05 V (max 0.1 V)";
test("compares the two loaded paths independently using only supplied limits", () => {
  assert.match(evaluate(paths + ". Are both paths OK?").answer ?? "", /Both controller paths/);
  assert.match(evaluate(paths.replace("200 mV", "201 mV")).answer ?? "", /on the feed path$/);
  assert.match(evaluate(paths.replace("0.05 V", "0.3 V")).answer ?? "", /on the ground path$/);
  assert.match(evaluate(paths.replace("200 mV", "201 mV").replace("0.05 V", "0.3 V")).answer ?? "", /feed and ground paths/);
  assert.equal(evaluate(paths + ". Is the power supply good?").answer, null);
  const low = evaluate(paths + ", pin-to-pin voltage 8.9 V (min 10 V). Is the power supply good?");
  assert.match(low.answer ?? "", /voltage is low/);
  assert.match(low.explanation, /source voltage under the same load/);
});

test("can complete a missing path or its permitted maximum in the same test", () => {
  const first = "TCM under load: ground drop 0.3 V (max 0.1 V). Are both paths OK?";
  assert.match(evaluate(first).owner.question ?? "", /feed drop/);
  assert.match(evaluate(first).explanation, /ground lost 0.3 V/);
  assert.match(evaluate(first, "During the same loaded test, feed drop 0.1 V (max 0.2 V).").answer ?? "", /ground path$/);
  assert.match(evaluate(paths.replace(" (max 0.1 V)", ""), "Same loaded test, ground maximum is 0.1 V.").answer ?? "", /Both controller paths/);
  assert.equal(evaluate(first, "On another car, feed drop 0.1 V (max 0.2 V).").answer, null);
});

test("rejects unloaded, mismatched, ambiguous or unsupported voltage evidence", () => {
  assert.match(evaluate("The TCM has continuity with the connector unplugged. Is the power supply good?").owner.question ?? "", /specified load/);
  for (const observation of [paths.replace("Under load", "At rest"), paths.replace("200 mV", "200 MV"),
    paths.replace("0.05 V", "-0.05 V"), paths.replace("ground drop", "CAN signal"),
    paths.replace("ground drop", "ECM ground drop"), paths.replace("ground drop", "feed drop"),
    paths.replace("200 mV", "possibly 200 mV"), paths + ". Do I need new tires?"]) {
    assert.equal(evaluate(observation).answer, null, observation);
  }
});

test("an owner can supply separate legs of the same loaded test across three turns", () => {
  const reply = replayMechanicConversation(["My transmission controller drops offline.",
    "Under load: feed drop 0.5 V (max 0.2 V).",
    "Same loaded test: ground drop 40 mV (max 0.1 V)."], {})!.guidance;
  assert.equal(reply.title, "Excess voltage loss on the feed path");
});
