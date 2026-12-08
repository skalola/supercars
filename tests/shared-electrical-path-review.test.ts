import { test } from "node:test";
import assert from "node:assert/strict";
import transfer from "../examples/mechanic-training/adaptive-implementation/release-6/transfer/questions.json";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const original = transfer.find(q => q.domain === "A6")!.question;
const review = (inquiry: string, followUp?: string | string[]) =>
  reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });

test("both audiences explain what an unloaded connector voltage establishes and give the loaded check", () => {
  const otherMotors = ["wiper motor", "blower motor", "fuel pump", "starter motor"].map(device =>
    `The ${device} was unplugged. We measured 12 V across its harness pins. Can this feed carry operating current?`);
  for (const inquiry of [original, ...otherMotors]) {
    const owner = replayMechanicConversation([inquiry], {})!.guidance;
    const shop = review(inquiry);
    assert.equal(shop.result.disposition, "ANSWERED");
    assert.equal(shop.result.answer, owner.title);
    assert.match(shop.result.explanation, /meter.*current/i);
    assert.ok("nextChecks" in shop.result);
    assert.deepEqual(shop.result.nextChecks, owner.nextChecks);
    assert.match(shop.result.nextChecks!.join(" "), /feed.*drop.*load/i);
    assert.deepEqual(shop.result.sources, owner.sources);
    assert.equal(shop.providerRequests, 0);
  }
});

test("a completed feed and return comparison supersedes the unloaded test on both follow-up formats", () => {
  for (const [result, title] of [
    ["above", "Localize the loaded feed-side loss"],
    ["within", "Both paths met their limits"],
  ]) {
    const next = `Under the same motor load, the feed drop was ${result} the service limit and the return drop was within the service limit.`;
    const owner = replayMechanicConversation([original, next], {})!.guidance;
    assert.equal(owner.title, title);
    for (const update of [next, [next]]) {
      const shop = review(original, update);
      assert.equal(shop.result.answer, title);
      assert.equal(shop.result.explanation, owner.detail);
      assert.deepEqual("nextChecks" in shop.result ? shop.result.nextChecks : undefined, owner.nextChecks);
      assert.equal(shop.providerRequests, 0);
    }
  }
});

test("a proposed, disputed, mismatched or signal-circuit reading cannot authorize a motor-load check", () => {
  for (const report of [
    "The window motor was not unplugged. We measured 12 V across its pins.",
    "The window motor is unplugged. The manual says the connector should show battery voltage.",
    "The window motor is unplugged. I did not measure voltage at its connector.",
    "The window motor is unplugged. The wiper connector shows battery voltage.",
    "The window motor is unplugged. I measured 12 V across the battery posts.",
    "The window motor was unplugged. After reconnecting it, I measured 9 V at its connector.",
    "The sensor harness is unplugged. Its signal pin shows 5 V.",
    "The window motor is unplugged. A substitute load was connected across its harness.",
  ]) {
    const q = report + " Can this feed carry operating current?";
    assert.notEqual(replayMechanicConversation([q], {})!.guidance.title, "Verify the path under load", q);
    assert.equal(review(q).result.disposition, "ABSTAIN", q);
  }
});

test("a topic change, unperformed check and urgent smoke report supersede the prior electrical answer", () => {
  for (const update of ["I did not perform the loaded test.", "New question: what does this tire noise mean?"]) {
    for (const followUp of [update, [update]]) assert.equal(review(original, followUp).result.disposition, "ABSTAIN");
  }
  const urgent = "Smoke is pouring from the dashboard. Can I continue?";
  for (const followUp of [urgent, [urgent]]) assert.equal(review(original, followUp).result.answer, "Get away from the vehicle");
});
