import assert from "node:assert/strict";
import test from "node:test";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import transfer from "../examples/mechanic-training/engineering-relations-transfer-v1.json";

test("partner calculations use the shared engineering relationships and abstain on an unrelated follow-up", () => {
  const expected = ["0.06 V", "1.5 A", "1200 rpm", "1200 events/min", "150 N", "Check the alternate return", "Halves it", "15 percentage points"];
  for (const [index, { turns }] of transfer.entries()) {
    const reply = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry: turns[0], followUp: turns[1] }));
    assert.equal(reply.result.answer, expected[index]);
    assert.equal(reply.providerRequests, 0);
  }
  const inquiry = "A heater has 3 ohms across 12 V. What current is expected?";
  const unrelated = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp: "With 6 V across a 4 ohm heater, how much current flows?" });
  assert.equal(unrelated.result.disposition, "ABSTAIN");
  assert.equal(unrelated.result.answer, null);
  assert.equal(engineeringInquiry.safeParse({ mode: "ENGINEERING_INQUIRY", inquiry: "x".repeat(501) }).success, false);
});

test("accepts a voltage report across a rated resistor and keeps measurements on separate loads distinct", () => {
  const check = (inquiry: string) => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result.answer;
  assert.equal(check("I measured 10 V across a 20-ohm resistor. How many amps should I measure?"), "0.5 A");
  assert.equal(check("I measured 10 V upstream of a 20-ohm resistor. How many amps should I measure?"), null);
  assert.equal(check("I measured 10 V across an open connector. A separate heater measures 20 ohms. How many amps should I measure?"), null);
});

test("binds voltage drop and current to the measured path at one operating point", () => {
  const check = (inquiry: string) => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result.answer;
  const measured = "Under load I measured 200 mV across the ground strap at 4 amps. ";
  for (const question of ["What is the strap resistance?", "What is the resistance?", "What is the resistance of the ground strap?"]) {
    assert.equal(check(measured + question), "0.05 Ω");
  }
  assert.equal(check(measured + "What is the feed strap resistance?"), null);
  assert.equal(check("I measured 5 A across the connector at 200 mV. What is its resistance?"), null);
  assert.equal(check("I read 75 mV across the connector with 3 A flowing through the lamp. What is its resistance?"), null);
  assert.equal(check("I read 75 mV across the connector. It carried 3 A yesterday. What is its resistance?"), null);
});

test("compares supplied joint operating angles and treats an inclusive limit as inclusive", () => {
  const answer = (inquiry: string) => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result;
  const pair = "The joint operating angles are 1.9° and 3.1°.";
  const limit = "The maximum angle difference is 1.2°.";
  assert.match(answer(pair + " " + limit + " What is their difference?").explanation, /meets the supplied maximum/);
  assert.equal(answer(limit + " " + pair + " Are the angles within the limit?").answer, "Within the limit");
  assert.equal(answer(pair + " " + limit.replace("1.2", "1.1") + " Are the angles within the limit?").answer, "Exceeds the limit");
  assert.equal(answer(pair + " How far apart are the angles?").answer, "1.2 degrees");
  assert.equal(answer(pair + " Are the angles within the limit?").answer, null);
  for (const unclear of [pair.replace("1.9°", "1.9 radians"), pair.replace("1.9", "-1.9"), pair.replace("joint operating", "shaft"), pair + " Yesterday they differed."]) {
    assert.equal(answer(unclear + " " + limit + " What is their difference?").answer, null);
  }
});

test("calculates a signed shim change from the supplied design response", () => {
  const answer = (relation: string, target = "0.22 mm") => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY",
    inquiry: `Shaft endplay measures 0.30 mm. The target endplay is ${target}. ${relation} What shim adjustment is needed?` }).result.answer;
  const removes = "Every 0.04 mm of added shim reduces float"; // A missing response magnitude is insufficient.
  assert.equal(answer(removes + "."), null);
  const rule = "Every 0.04 mm of added shim reduces 0.02 mm of play.";
  assert.equal(answer(rule), "Add 0.16 mm");
  assert.equal(answer(rule, "0.34 mm"), "Remove 0.08 mm");
  assert.equal(answer(rule, "0.30 mm"), "No shim change");
  assert.equal(answer(rule.replace("added", "removed")), "Remove 0.16 mm");
  assert.equal(answer(rule.replace("reduces", "increases")), "Remove 0.16 mm");
  assert.equal(answer(rule.replace("0.02", "0")), null);
  assert.equal(answer(rule.replace("0.04", "-0.04")), null);
  assert.equal(answer(rule.replace("0.02 mm", "0.02 inches")), null);
  assert.equal(answer(rule + " Another shaft has different clearance."), null);
});

test("understands front and rear labels and direct questions about changing a shim", () => {
  const check = (inquiry: string) => reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry }).result.answer;
  const angles = "The front joint operating angle is 2.3° and the rear joint operating angle is 3.7°. How far apart are the angles?";
  assert.equal(check(angles), "1.4 degrees");
  assert.equal(check(angles.replace("rear", "front")), null);
  const report = "Shaft endplay measures 0.30 mm. The target is 0.22 mm. Every 0.04 mm of added shim reduces 0.02 mm of play.";
  assert.equal(check(report + " How much shim should I add?"), "Add 0.16 mm");
  assert.equal(check(report + " How much shim should I remove?"), "Add 0.16 mm");
});
