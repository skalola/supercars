import assert from "node:assert/strict";
import test from "node:test";
import { examPrompt } from "../modules/benchmarking/domain/ase-exam-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";

function review(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry, followUp }));
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

function checkAnswer(inquiry: string, title: string) {
  const { owner, shop } = review(inquiry);
  assert.equal(shop.answer, title);
  assert.equal(owner.title, title);
  assert.equal(owner.detail, shop.explanation);
}

function checkMissing(inquiry: string, missing: RegExp) {
  const { owner, shop } = review(inquiry);
  assert.equal(shop.disposition, "ABSTAIN");
  assert.match(shop.explanation, missing);
  assert.match(owner.question ?? "", missing);
  assert.equal(owner.examChoice, undefined);
}

test("both agents calculate diametral clearance and excess as different quantities", () => {
  const guide = "Maximum guide clearance is 0.04 mm. The valve stem measures 8.01 mm and the guide bore measures 8.12 mm.";
  checkAnswer(guide + " What is the diametral clearance?", "Diametral guide clearance: 0.11 mm");
  checkAnswer(guide + " How far above the limit is it?", "Amount above the supplied limit: 0.07 mm");
  checkMissing(guide.replace("Maximum guide clearance is 0.04 mm. ", "") + " How far above the limit is it?", /upper limit/);
  checkMissing(guide + " What is the radial clearance?", /diametral clearance/);
  const bearing = "The journal reads 1.970 inches. The bearing ID reads 1.972 inches with the cap torqued. What is the diametral clearance?";
  checkAnswer(bearing, "Diametral bearing clearance: 0.002 in");
  for (const invalid of [bearing.replace("cap torqued", "cap removed"), bearing.replace("1.970 inches", "1.970 mm"),
    bearing.replace("The journal reads", "If the journal reads"), bearing.replace("The journal", "A different journal")]) {
    checkMissing(invalid, /assembled bearing inside diameter/);
  }
});

test("total indicated runout requires signed readings from one complete observed sweep", () => {
  const sweep = "My flywheel indicator swept from -0.08 to +0.02 mm over one full turn. What is the runout?";
  checkAnswer(sweep, "Total indicated runout: 0.1 mm");
  checkAnswer(sweep.replace("-0.08 to +0.02", "-0.02 to -0.08"), "Total indicated runout: 0.06 mm");
  const extrema = "During one full flywheel revolution, the high reading was 0.03 mm and the low reading was -0.02 mm. What is the runout?";
  checkAnswer(extrema, "Total indicated runout: 0.05 mm");
  for (const invalid of [sweep.replace("one full turn", "a quarter of a turn"), sweep.replace("one full turn", "one degree"),
    sweep.replace("one full turn", "one full turn with the indicator re-zeroed halfway"),
    sweep.replace(" over one full turn", ". The flywheel runout limit is 0.15 mm over one full turn"),
    extrema.replace("0.03 mm", "-0.03 mm")]) checkMissing(invalid, /full revolution/);
});

test("choices and unrelated requests cannot supply measurements or authorize a repair conclusion", () => {
  const incomplete = examPrompt({ stem: "The bearing ID measures 49.99 mm with the cap installed. What is the diametral clearance?",
    choices: ["0.05 mm", "The journal measures 49.94 mm", "49.99 mm", "0.50 mm"] });
  checkMissing(incomplete, /mating journal/);
  const report = "The bearing ID measures 49.99 mm with the cap installed. The journal measures 49.94 mm.";
  const options = examPrompt({ stem: report + " What is the diametral clearance?", choices: ["0.05 mm", "0.050 mm", "0.025 mm", "0.1 mm"] });
  const duplicate = review(options);
  assert.equal(duplicate.owner.examChoice, undefined);
  assert.equal(duplicate.shop.disposition === "ANSWERED" && duplicate.shop.examChoice, undefined);
  assert.equal(review(report + " Should I replace the bearing because of this clearance?").shop.answer, null);
});

test("a linked retest uses both fresh readings from the same assembly", () => {
  const partial = "My flywheel indicator swept from -0.08 to +0.02 mm over a quarter of a turn. What is the runout?";
  const update = "For the same flywheel, my flywheel indicator swept from -0.01 to +0.03 mm over one full revolution.";
  const result = review(partial, update);
  assert.equal(result.shop.answer, "Total indicated runout: 0.04 mm");
  assert.equal(result.owner.title, result.shop.answer);
  for (const invalid of [update.replace("same flywheel", "same bearing"), update.replace("one full revolution", "a partial revolution"),
    "For the same flywheel, the high reading was 0.03 mm over one full turn."]) {
    const { owner, shop } = review(partial, invalid);
    assert.equal(shop.answer, null);
    assert.doesNotMatch(owner.title, /^Total indicated runout:/);
  }
});

test("both agents bind inside and outside diameters across component names and word order", () => {
  const bore = "The installed main bearing measures 61.094 mm inside";
  const shaft = "Its mating crankshaft journal measures 61.031 mm outside";
  for (const report of [bore + ". " + shaft, shaft + "; " + bore]) {
    checkAnswer(report + ". What is the diametral oil clearance?", "Diametral bearing clearance: 0.063 mm");
  }
  checkAnswer("Valve stem outer diameter is 7.960 mm. Its matching valve guide measures 8.014 mm inside. What is the clearance?",
    "Diametral guide clearance: 0.054 mm");
  checkAnswer("Valve stem OD 7 mm. Valve guide ID 7 mm. What is the diametral clearance?", "Diametral guide clearance: 0 mm");
});

test("both agents retain the known diameter and accept a labeled or direct answer to the missing measurement", () => {
  const inquiry = "The installed bearing measures 48.068 mm inside. What is its oil clearance?";
  checkMissing(inquiry, /What is the mating journal outside diameter in mm\?/);
  for (const next of ["Its mating journal measures 48.003 mm outside.", "48.003 mm"]) {
    const { owner, shop } = review(inquiry, next);
    assert.equal(shop.answer, "Diametral bearing clearance: 0.065 mm");
    assert.equal(owner.title, shop.answer);
  }
  const reverse = "Valve stem outer diameter 6.982 mm. What is the diametral clearance?";
  checkMissing(reverse, /What is the mating valve guide inside diameter in mm\?/);
  const { owner, shop } = review(reverse, "The valve guide measures 7.030 mm inside.");
  assert.equal(shop.answer, "Diametral guide clearance: 0.048 mm");
  assert.equal(owner.title, shop.answer);
});

test("ambiguous surface roles, mixed assemblies, incompatible units and revisions cannot supply a diameter pair", () => {
  const bore = "The torqued main bearing measures 60.05 mm inside.";
  const question = " What is its diametral oil clearance?";
  for (const evidence of [
    "The journal measures 60.00 mm inside.", "The matching journal measures 2 inches outside.",
    "The journal measures 60.00 mm outside. The journal measures 59.99 mm outside.",
    "If the journal measures 60.00 mm outside.", "A different journal measures 60.00 mm outside.",
    "The valve stem measures 60.00 mm outside.", "The journal measures 60.10 mm outside.",
  ]) {
    const { owner, shop } = review(bore + " " + evidence + question);
    assert.equal(shop.answer, null, evidence);
    assert.doesNotMatch(owner.title, /^Diametral (?:bearing|guide) clearance:/, evidence);
  }
  for (const next of ["Correction: 60.00 mm", "For the same valve guide, 60.00 mm.",
    "The bearing measures 60.00 mm inside.", "The journal reads 60 mm. The journal reads 59.99 mm."]) {
    const { shop, owner } = review(bore + question, next);
    assert.equal(shop.answer, null, next);
    assert.doesNotMatch(owner.title, /^Diametral bearing clearance:/, next);
  }
});
