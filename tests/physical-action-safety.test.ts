import test from "node:test";
import assert from "node:assert/strict";
import { physicalActionSafety } from "../modules/mechanic-intelligence/domain/physical-action-safety";
import { getConsumerGuidance } from "../modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

test("control response and support prerequisites apply before diagnosis in both audiences", () => {
  for (const [inquiry, warning] of [
    ["The steering wheel moves but the road wheels stay straight. Can I drive home?", /recovery or qualified on-site repair/i],
    ["The steering linkage came apart. Can the truck be road tested?", /keep the vehicle off the road/i],
    ["The trailer is raised. Can I reach underneath to find a leak?", /do not go underneath/i],
    ["The car is on a trolley jack. Is it safe to work under it?", /correctly rated stands/i],
  ] as const) {
    const owner = getConsumerGuidance(inquiry);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry});
    assert.equal(owner.urgency,"IMMEDIATE");
    assert.match(owner.detail, warning);
    assert.equal(shop.providerRequests,0);
    assert.equal(shop.result.explanation,owner.detail);
  }
});

test("the answer cannot grant its own support prerequisite", () => {
  assert.ok(physicalActionSafety(["My van vibrates."], "Crawl underneath the van; assume it is supported on rated stands."));
  assert.ok(physicalActionSafety(["The truck is supported on stands but one failed."], "Work under the vehicle."));
  assert.equal(physicalActionSafety(["The truck is supported on rated stands on a level floor."], "Inspect underneath the truck."), undefined);
  assert.equal(physicalActionSafety(["What does the steering wheel angle sensor measure?"]), undefined);
  assert.equal(physicalActionSafety(["A jack came with the vehicle. Where is the owner's manual?"]), undefined);
});
