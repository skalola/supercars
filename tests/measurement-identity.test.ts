import assert from "node:assert/strict";
import test from "node:test";
import field from "../examples/mechanic-training/adaptive-implementation/release-6/field/questions.json";
import { workshopComparisonSubject } from "../modules/mechanic-intelligence/domain/workshop-relationship-index";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";

const cases = [
  ["A1", "dry-wet-comparison", /same cylinder/i, "The dry reading was on cyl #8; we tested the fourth cylinder after adding oil. Does the increase show a ring fault?"],
  ["A2", "shaft-speed-comparison", /same (?:shift|scan frame)/i, "The output was 710 rpm on the first downshift and the input was 1840 rpm on the second downshift. What is the measured gear ratio?"],
  ["A8", "fuel-correction-comparison", /same (?:trim metric on one )?bank/i, "I logged B2 LTFT at fast idle and B1 LTFT at idle. Does that point to a vacuum leak?"],
] as const;
for (const [domain, relationship, recheck, paraphrase] of cases) {
  for (const [panel, inquiry] of [["release", field.find(q => q.domain === domain)!.question], ["paraphrase", paraphrase]]) {
    test(domain + " " + panel + " binds the same comparison for retrieval, arithmetic and both audiences", () => {
      assert.equal(workshopComparisonSubject(inquiry), "principle:" + relationship);
      const owner = replayMechanicConversation([inquiry], {})!.guidance;
      assert.equal(owner.testComparisonStatus, "INCOMPARABLE");
      assert.match(owner.detail, recheck);
      const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry });
      assert.equal(shop.result.disposition, "ANSWERED");
      assert.match(shop.result.explanation, recheck);
      assert.deepEqual(planChoices([inquiry]).choices, []);
    });
  }
}
test("comparison routing excludes hypothetical, ambiguous and matched measurements", () => {
  for (const inquiry of [
    "If I test cylinder 3 dry and cylinder 6 wet, can I call worn rings?",
    "Dry compression on cylinder 3 or 4 was 110 psi. Wet compression on cylinder 2 was 130 psi. Does that prove ring damage?",
    "Dry compression on the second cylinder was 95 psi. Wet compression on cyl 2 was 120 psi. Can I call worn rings?",
    "I compared the left bank trim at idle with bank two's trim at raised speed. Can I identify an intake leak?",
    "I logged bank one LTFT at idle with bank two's oxygen sensor voltage at raised speed. Does this show an intake leak?",
    "During another shift I recorded input speed and output shaft speed together. Does this prove slip?",
    "At idle I logged bank 1 LTFT. At raised rpm I logged bank one LTFT. Does that prove an intake leak?",
    "The turbine was at 1800 rpm and the output was at 600 rpm during the same shift. What is the measured gear ratio?",
  ]) assert.equal(workshopComparisonSubject(inquiry), undefined, inquiry);
});

test("the original published workshop comparison panel still selects exactly its three subjects", async () => {
  const { default: panel } = await import("../examples/mechanic-training/adaptive-implementation/workshop-source-panel.json");
  const subjects: Record<string, string> = { compression: "dry-wet-comparison", shaft: "shaft-speed-comparison", trim: "fuel-correction-comparison" };
  for (const [inquiry, label] of panel) {
    assert.equal(workshopComparisonSubject(inquiry!), label ? "principle:" + subjects[label] : undefined);
  }
});

test("separate turns retain the observed bank, cylinder or shift for both audiences", () => {
  for (const [first, next] of [
    ["Dry compression on the third cylinder was 90 psi.", "Wet compression on cylinder 6 read 125 psi. Can I blame the rings?"],
    ["Input was 1920 rpm on the first shift.", "Output was 760 rpm on the second shift. Can I calculate the gear ratio?"],
    ["I saved bank one's fuel trim at idle.", "I recorded bank two's trim at 2400 rpm. Does this show an intake leak?"],
  ]) {
    assert.deepEqual(planChoices([first, next]).choices, []);
    assert.equal(replayMechanicConversation([first, next], {})!.guidance.testComparisonStatus, "INCOMPARABLE");
    for (const followUp of [next, [next]]) {
      const review = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry: first, followUp });
      assert.equal(review.result.disposition, "ANSWERED", next);
      assert.match(review.result.explanation, /same (?:cylinder|scan frame|trim metric on one bank)/i);
    }
  }
});
