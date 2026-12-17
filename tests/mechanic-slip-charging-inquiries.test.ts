import assert from "node:assert/strict";
import test from "node:test";
import { examPrompt } from "../modules/benchmarking/domain/ase-exam-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";

function review(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry, followUp }));
  assert.equal(shop.providerRequests, 0);
  return { owner, partner: shop.result };
}

const slip = "TCC commanded locked in a stable gear. The maximum slip is 35 rpm. Turbine and engine speeds are 1,760 and 1,845 rpm.";
const measured = " What is the signed converter slip?";
const excess = " How far above the supplied limit is it?";

test("the signed slip and the excess over a locked-clutch limit remain different answers", () => {
  for (const [inquiry, title] of [
    [slip + measured, "Converter slip: 85 rpm"],
    [slip + excess, "Amount above the supplied limit: 50 rpm"],
    [slip.replace("1,760", "1,900") + measured, "Converter slip: -55 rpm"],
    [slip.replace("locked", "released") + measured, "Converter slip: 85 rpm"],
  ]) {
    const { owner, partner } = review(inquiry);
    assert.equal(owner.title, title);
    assert.equal(partner.answer, title);
    assert.equal(partner.explanation, owner.detail);
  }
  for (const changed of [slip.replace("locked", "modulated"), slip.replace(" in a stable gear", ""), slip.replace("The maximum slip is 35 rpm. ", "")]) {
    const { owner, partner } = review(changed + excess);
    assert.match(owner.question ?? "", /slip limit/);
    assert.equal(partner.answer, null);
    assert.match(partner.explanation, /commanded clutch state/);
  }
});

test("separate scan frames, missing turbine data and hypothetical RPM cannot establish slip", () => {
  const separate = "TCC slip. Engine speed 1950 rpm. On the next scan frame turbine speed 1690 rpm.";
  for (const report of [separate, "TCC slip. Engine speed 1950 rpm. Turbine speed 1690 rpm.",
    "TCC slip. Engine speed 1950 rpm and output shaft speed 1690 rpm.",
    "TCC slip. Suppose engine and turbine speeds were 1950 and 1690 rpm."]) {
    const { owner, partner } = review(report + measured);
    assert.match(owner.question ?? "", /same scan sample/);
    assert.equal(partner.answer, null);
  }
  const follow = review(separate + measured, "In the same scan frame, engine speed 1720 rpm and turbine speed 1705 rpm.");
  assert.equal(follow.owner.title, "Converter slip: 15 rpm");
  assert.equal(follow.partner.answer, follow.owner.title);
  const single = review(separate + measured, "In the same scan frame, turbine speed 1705 rpm.");
  assert.equal(single.partner.answer, null);
  assert.doesNotMatch(single.owner.title, /245 rpm/);
  const confirmation = "Both readings were captured in the same scan frame.";
  assert.equal(review(separate + measured, confirmation).partner.answer, null);
  const qualified = review(separate.replace("On the next scan frame turbine", "Turbine") + measured, confirmation);
  assert.equal(qualified.partner.answer, "Converter slip: 260 rpm");
  assert.equal(qualified.owner.title, qualified.partner.answer);
  const empty = review(examPrompt({ stem: "TCC slip. Engine speed 1950 rpm. What is the measured slip?",
    choices: ["90 rpm", "Turbine speed 1860 rpm", "1950 rpm", "180 rpm"] }));
  assert.equal(empty.owner.examChoice, undefined);
  assert.equal(empty.partner.answer, null);
});

const charging = "With a charging load applied, the positive battery post reads 13.92 V and the alternator output stud reads 14.28 V relative to the same reference";
const segment = "Which segment accounts for the observed 360 mV difference?";
const drop = "What is the signed output-path voltage drop?";

test("the charging segment is identifiable before timing is confirmed, and signed drop follows circuit direction", () => {
  const endpoints = review(charging + ". " + segment);
  assert.equal(endpoints.partner.answer, "Output stud to battery positive");
  assert.equal(endpoints.owner.title, endpoints.partner.answer);
  assert.match(endpoints.partner.explanation, /confirm.*same instant/i);
  const pending = review(charging + ". " + drop);
  assert.equal(pending.partner.answer, null);
  assert.match(pending.owner.question ?? "", /captured together/);
  const verified = review(charging + ". " + drop, "Both readings were captured together under that load.");
  assert.equal(verified.partner.answer, "Signed output-path drop: 0.36 V");
  assert.equal(verified.owner.title, verified.partner.answer);
  const reverse = review(charging.replace("14.28", "13.52") + " at the same instant. " + drop);
  assert.equal(reverse.partner.answer, "Signed output-path drop: -0.4 V");
  const explicit = review(charging.replace("applied, the", "applied, at the same instant, the") + ". " + drop);
  assert.equal(explicit.partner.answer, "Signed output-path drop: 0.36 V");
});

test("a quoted drop, changed ground or moved probe cannot substitute for comparable measurements", () => {
  for (const inquiry of [charging + ". " + segment.replace("360", "390"),
    charging.replace("the same reference", "different ground points") + ". " + segment,
    charging + " at different times. " + segment,
    charging.replace("the alternator output stud reads", "the alternator output stud specification is") + ". " + segment,
    charging + " but the ground probe was moved. " + segment]) {
    const { owner, partner } = review(inquiry);
    assert.equal(partner.answer, null);
    assert.doesNotMatch(owner.title, /^Output stud to battery positive$|^Signed output-path drop/);
  }
});
