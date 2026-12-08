import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function review(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

function answered(inquiry: string, title: string, followUp?: string) {
  const { owner, shop } = review(inquiry, followUp);
  assert.equal(shop.answer, title, inquiry);
  assert.equal(owner.title, title);
  assert.ok(owner.sources.length);
  return owner;
}

test("keeps condenser air inlet and outlet roles through different units and reversed order", () => {
  const inquiry = "At the condenser, outlet air was 86 F and inlet air was 20 C. What do the air readings show?";
  assert.match(answered(inquiry, "The air gained heat").detail, /10 °C/);
  answered(inquiry.replace("20 C", "30 C"), "No measured air temperature change");
  answered("Air going into the condenser was 24 C and air coming out was 24 C. What does that mean?", "No measured air temperature change");
  answered(inquiry.replace("20 C", "35 C"), "The air cooled");
  for (const invalid of [inquiry.replace("inlet air", "inlet refrigerant"), inquiry.replace("inlet air", "outlet air"),
    inquiry.replace("20 C", "20 psi"), inquiry.replace("20 C", "20 C yesterday"), inquiry.replace("What do the air readings show?", "Is the system overcharged?")]) {
    assert.equal(review(invalid).shop.answer, null);
  }
});

test("accepts the missing air temperature in the same condenser test", () => {
  const inquiry = "At the condenser, inlet air was 18 C. What do the air readings show?";
  assert.match(review(inquiry).owner.question ?? "", /outlet air/i);
  answered(inquiry, "The air gained heat", "During that same test, outlet air was 27 C.");
  assert.equal(review(inquiry, "Yesterday, outlet air was 27 C.").shop.answer, null);
  assert.equal(review(inquiry, "During that same test, outlet refrigerant was 27 C.").shop.answer, null);
});

test("keeps pressure sheet position separate from cylinder identity until the order is supplied", () => {
  const inquiry = "A cranking compression sheet lists 155, 120 and 153 psi under identical conditions. Which cylinder warrants confirmation first?";
  answered(inquiry, "Reading 2 is lowest");
  answered(inquiry, "Cylinder 6 is lowest", "The sheet lists cylinders 4, 6 and 2 in that order.");
  for (const follow of ["The sheet lists cylinders 4 and 6 in that order.", "The sheet lists cylinders 4, 4 and 2 in that order."]) {
    assert.equal(review(inquiry, follow).shop.answer, null);
  }
  const noConditions = inquiry.replace(" under identical conditions", "");
  assert.equal(review(noConditions).shop.answer, null);
  answered(noConditions, "Reading 2 is lowest", "All readings were measured under the same conditions.");
  const labeled = "Cranking compression, same conditions. Cylinder 6: 9 bar, cylinder 3: 7 bar. Which cylinder is lowest?";
  answered(labeled, "Cylinder 3 is lowest");
  for (const invalid of [labeled.replace("same conditions", "unknown conditions"), labeled.replace("7 bar", "7 psi"),
    inquiry.replace("identical", "different"), inquiry.replace("120", "-120"), inquiry.replace("120", "possibly 120")]) {
    assert.equal(review(invalid).shop.answer, null);
  }
});

test("separates observed relative balance from absolute pressure or a failed component", () => {
  const inquiry = "During a relative compression comparison all cylinders give similar peaks. What result has the test established?";
  assert.match(answered(inquiry, "Relative uniformity under these test conditions").detail, /absolute pressure/);
  answered("Relative compression showed one repeatedly weak peak. What does this show?", "Uneven relative cranking effort");
  for (const invalid of [inquiry.replace("give similar", "might give similar"), inquiry.replace("similar peaks", "similar peaks except one"),
    inquiry.replace("What result has the test established?", "Which valve is leaking?")]) assert.equal(review(invalid).shop.answer, null);
});

test("mixed condenser probes preserve the air observation and allow its missing counterpart", () => {
  const inquiry = "At the condenser, the outlet refrigerant line was 42 C and inlet air was 25 C. How much did the air warm up?";
  const initial = review(inquiry);
  assert.match(initial.owner.question ?? "", /outlet air/);
  assert.equal(initial.shop.answer, null);
  assert.match(initial.shop.explanation, /outlet air/);
  const final = answered(inquiry, "The air gained heat", "During that same test, outlet air was 31 C.");
  assert.match(final.detail, /6 °C warmer/);
  const reversed = review("At the condenser, outlet air was 36 C and the inlet refrigerant line was 21 C. How much did the air warm up?");
  assert.match(reversed.shop.explanation, /inlet air/);
  assert.equal(review(inquiry, "During that same test, inlet air was 31 C.").shop.answer, null);
  assert.equal(review(inquiry, "Yesterday, outlet air was 31 C.").shop.answer, null);
});

test("shop notes keep unlabeled pressure positions, ties and explicit cylinder IDs", () => {
  const note = "My shop wrote 11, 7 and 10 bar on a cranking compression sheet. Same test conditions, no cylinder labels. Can we tell which cylinder is low?";
  assert.match(answered(note, "Reading 2 is lowest").detail, /sheet to its cylinder/);
  answered(note, "Cylinder 4 is lowest", "The sheet lists cylinders 6, 4 and 2 in that order.");
  answered(note.replace("11, 7 and 10", "7, 10 and 7"), "Readings 1 and 3 are lowest");
  const labeled = "Compression check, same conditions. Cylinder 8: 162 psi, cylinder 5: 108 psi, cylinder 3: 159 psi. Which cylinder should I check first?";
  answered(labeled, "Cylinder 5 is lowest");
  const disputed = labeled.replace("same conditions.", "same conditions, no cylinder labels.");
  const conflict = review(disputed);
  assert.equal(conflict.shop.answer, null);
  assert.match(conflict.shop.explanation, /which cylinder, if known/i);
  assert.equal(conflict.owner.title, "Confirm the cylinder labels");
  answered(disputed, "Cylinder 5 is lowest", "The sheet lists cylinders 8, 5 and 3 in that order.");
  assert.equal(review(disputed, "The sheet lists cylinders 8, 3 and 5 in that order.").shop.answer, null);
  const different = review(note.replace("Same test conditions", "Different cranking speeds"));
  assert.equal(different.shop.answer, null);
  assert.doesNotMatch(different.owner.title, /lowest/);
});
