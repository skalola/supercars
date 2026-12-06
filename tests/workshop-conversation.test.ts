import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import assert from "node:assert/strict";
import test from "node:test";
import { roadNoiseComparison } from "../modules/mechanic-intelligence/domain/road-noise-comparison";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { engineeringInquiry, prepareEngineeringConversation, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const opening = "I heard a whine while driving.";
const updates = ["It goes away when I stop.", "Actually, I can hear it at rest.", "What should the shop check next?"];

test("a correction persists across a subsequent question in both audiences", () => {
  const messages = [opening, ...updates];
  const owner = replayMechanicConversation(messages, {})!;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: opening, followUp: updates });
  assert.equal(owner.observations.length, 4);
  assert.equal(owner.guidance.title, "Localize the sound with the vehicle stationary");
  assert.equal(shop.result.answer, owner.guidance.title);
});

test("ambiguous, conflicting and unobserved reports cannot establish a shared source", () => {
  assert.equal(roadNoiseComparison([opening, "It goes away when I stop.", "I still hear it at rest."])?.testComparisonStatus, "MISSING_CONTROL");
  for (const report of ["The rattle disappears at rest.", "If it disappears at rest.", "Will a hub bearing replacement fix it?", "I have not checked it at rest."]) {
    assert.equal(roadNoiseComparison([opening, report]), undefined, report);
  }
  assert.equal(roadNoiseComparison(["It goes away when I stop."]), undefined);
});

test("the partner contract bounds history and isolates a new topic before retrieval", () => {
  const base = { mode: "ENGINEERING_INQUIRY" as const, inquiry: opening };
  for (const invalid of [[], Array(5).fill("update"), ["x".repeat(501)]]) {
    assert.equal(engineeringInquiry.safeParse({ ...base, followUp: invalid }).success, false);
  }
  const newIssue = "A heater has 3 ohms across 12 V. What current is expected?";
  assert.deepEqual(prepareEngineeringConversation({ ...base, followUp: [...updates.slice(0, 2), "Separate problem: " + newIssue] }).turns, [newIssue]);
  assert.equal(reviewEngineeringInquiry({ ...base, followUp: [...updates.slice(0, 2), "Separate problem: " + newIssue] }).result.answer, "4 A");
});

test("a diagnostic inference cannot subtract readings from separately numbered test sites", () => {
  const report = "I got 80 psi at #2. I got 115 psi at #3.";
  const candidate = "difference q1 q0";
  assert.ok(!planChoices([report + " Is that evidence that the valve failed?"]).choices.includes(candidate));
  assert.ok(planChoices([report + " What is the difference between the readings?"]).choices.includes(candidate));
});
