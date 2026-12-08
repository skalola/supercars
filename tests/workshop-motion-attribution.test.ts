import test from "node:test";
import assert from "node:assert/strict";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { stationaryRotation } from "../modules/mechanic-intelligence/domain/stationary-rotation";
import { frontTireExchange } from "../modules/mechanic-intelligence/domain/front-tire-exchange";

test("an rpm-linked stationary noise constrains its source for either audience", () => {
  const report = "The hum follows engine revs at a standstill.";
  const ask = "Could a hub bearing cause it?";
  const inquiry = report + " " + ask;
  const owner = getConsumerGuidance(inquiry);
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
  assert.match(owner.detail, /hubs are stationary/);
  assert.match(owner.detail, /clutch engaged and disengaged/);
  assert.equal(owner.detail, shop.result.explanation);
  for (const counter of ["on rollers", "on a lift", "only when moving", "but it disappears when parked", "with the wheels spinning"])
    assert.equal(stationaryRotation(report.toLowerCase().slice(0, -1) + " " + counter, ask.toLowerCase()), undefined);
  assert.equal(stationaryRotation("if the hum follows engine rpm while stopped", ask.toLowerCase()), undefined);
});

test("relative pull comparisons preserve explicit controls and do not invent corners", () => {
  const move = "we crossed the front wheels";
  const reversal = "the pull switched sides on the same flat road";
  const same = "the pull stayed the same on the same flat road";
  const finding = frontTireExchange([move, reversal]);
  assert.match(finding?.detail ?? "", /Both moved/);
  assert.doesNotMatch(finding!.detail, /pulled (?:left|right)|undefined/);
  assert.match(frontTireExchange([move, same])!.title, /same side/);
  const missingRoad = frontTireExchange([move, "the pull reversed"]);
  assert.ok(missingRoad && "question" in missingRoad);
  assert.match(missingRoad.question ?? "", /same level/);
  assert.match(frontTireExchange([move, "we adjusted the front toe", reversal])!.detail, /cannot isolate/);
  assert.match(frontTireExchange(["we moved lf to rf", reversal])!.title, /Confirm which/);
  assert.match(frontTireExchange(["it pulled left", move, "it pulled left", reversal])!.title, /Clarify/);
  assert.equal(frontTireExchange([reversal, move]), undefined);
});

test("a narrated wheel intervention retains the surface for each observation", () => {
  for (const [first, second] of [["left-sloping", "right-sloping"], ["level", "left-sloping"]]) {
    const inquiry = `The truck drifted right on a ${first} lane, then drifted left after the shop swapped the front tires and drove on a ${second} lane. Does that isolate a tire as the cause?`;
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({mode: "ENGINEERING_INQUIRY", inquiry});
    assert.match(owner.detail, /slope and tire position both changed/i);
    assert.equal(shop.result.explanation, [owner.detail, owner.question].join(" "));
  }
});
