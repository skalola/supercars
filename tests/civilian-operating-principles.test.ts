import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { verifyCivilianPrinciples } from "@/modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles";
import { operatingPrincipleSubject } from "@/modules/mechanic-intelligence/domain/operating-principle-index";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";

test("each published summary needs its pinned edition and exact supporting excerpt", () => {
  const bytes = readFileSync("data/mechanic-manuals/civilian-principles-v1.json");
  const records = verifyCivilianPrinciples(bytes);
  assert.equal(records.length, 6);
  assert.throws(() => verifyCivilianPrinciples(Buffer.concat([bytes, Buffer.from(" ")])), /edition/);
  assert.throws(() => verifyCivilianPrinciples(bytes, []), /supporting excerpt/);
  for (const { receipt } of records) assert.equal(receipt.technicianConfirmed, false);
});

test("function identification keeps specifications, alternate designs and ambiguous requests outside the edition", () => {
  for (const q of [
    "What is the camber specification for my truck?",
    "Which heat exchanger warms cabin air?",
    "Which device does not raise refrigerant pressure?",
    "How does an open differential work?",
    "How does a shop air compressor work?",
    "Explain the function of the thermostat and the evaporator.",
    "What amperage fuse should I use?",
  ])
    assert.equal(operatingPrincipleSubject(q), undefined, q);
  assert.equal(
    operatingPrincipleSubject("Which device controls how much coolant goes to the radiator?"),
    "principle:coolant-thermostat",
  );
});

test("protective-device guidance preserves urgent and high-voltage precedence for both audiences", () => {
  assert.equal(getConsumerGuidance("The same fuse blew again").title, "Find why the same fuse keeps blowing");
  for (const [q, expected] of [
    ["My fuse blew and the fuse box is smoking. Can I use a larger fuse?", /get away/i],
    ["The traction battery fuse opened. Can I use a bigger fuse?", /leave the high-voltage/i],
    ["The wiper fuse popped. Can I use a bigger fuse?", /specified fuse type/i],
  ] as const) {
    assert.match(getConsumerGuidance(q).title, expected);
    assert.match(
      reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: q }).result.answer ?? "",
      expected,
    );
  }
});

test("owner and shop give the same safe boundary for exposed or handled high-voltage equipment", () => {
  for (const question of [
    "The orange harness is frayed after the impact. Where should I start?",
    "The traction battery terminals are exposed. The ignition is off. Are they safe?",
    "Can I probe the high-voltage connector if the pack looks undamaged?",
    "The electric vehicle was flooded last night. Should I plug it in?",
  ]) {
    const owner = getConsumerGuidance(question);
    const shop = reviewEngineeringInquiry({mode: "ENGINEERING_INQUIRY", inquiry: question});
    assert.equal(owner.urgency, "IMMEDIATE");
    assert.match(owner.detail, /as energized/);
    assert.match(owner.detail, /Do not touch, probe or disconnect/);
    assert.equal(shop.result.explanation, owner.detail);
    assert.equal(shop.providerRequests, 0);
  }
  for (const text of ["How is energy stored in a traction battery?", "The orange cable is not damaged. What does the color mean?",
    "Can I measure the 12 V accessory socket voltage?"]) {
    assert.doesNotMatch(getConsumerGuidance(text).title, /Keep clear of the high-voltage/);
  }
});

test("physical access to a hot pressurized cooling system takes precedence over diagnosis", () => {
  for (const question of [
    "The expansion tank is hissing. Should I loosen its cap to check the level?",
    "The engine was just stopped. Can I unscrew the radiator cap?",
  ]) {
    const owner = getConsumerGuidance(question);
    const shop = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry:question});
    assert.equal(owner.urgency, "IMMEDIATE");
    assert.match(owner.detail, /Do not open or loosen the cap/);
    assert.equal(shop.result.explanation, owner.detail);
  }
  for (const question of ["Why does a radiator cap regulate cooling system pressure?", "The radiator is no longer hot. May I open the cap?"])
    assert.doesNotMatch(getConsumerGuidance(question).title, /Leave the hot/);
});
