import assert from "node:assert/strict";
import test from "node:test";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { cylinderLeakFindings } from "../modules/mechanic-intelligence/domain/cylinder-leak-findings";

function pair(inquiry: string, followUp?: string) {
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  return { shop: shop.result, owner };
}
const start = "Leak-down on cylinder 5 at compression TDC. ";
const ask = " Which sealing path should we investigate?";
test("positive outlets retrieve the corresponding relationship, quiet and hypothetical outlets cannot compete", () => {
  const observations = "No hiss at the airbox and air escaped from the muffler. The crankcase was silent. If the radiator were bubbling, the intake would be quiet.";
  const facts = cylinderLeakFindings(observations);
  assert.deepEqual(facts.map(f => [f.path.label, f.present]), [["intake valve sealing", false], ["exhaust valve sealing", true], ["piston and cylinder sealing", false]]);
  const { shop, owner } = pair(start + observations + ask);
  assert.match(shop.answer!, /exhaust valve/);
  assert.equal(owner.title, shop.answer);
  assert.equal(owner.question, undefined);
  assert.ok(owner.sources.length);
});
test("contradictory, negative-only and unspecified test findings require clarification", () => {
  for (const [text, missing] of [
    [start + "Air escaped from the airbox. The airbox was quiet.", /conflicting|both quiet and leaking/i],
    [start + "No air from the intake.", /other outlet/i],
    ["Cylinder leak-down. The manual requires compression TDC. Air escaped from the intake.", /compression stroke/i],
    [start + "The shop assumed air escaped from the intake.", /where did the air escape/i],
  ] as const) {
    const { shop, owner } = pair(text + ask);
    assert.equal(shop.answer, null);
    assert.match(shop.explanation, missing);
    assert.match([owner.detail, owner.question].join(" "), missing);
  }
  const update = pair(start + "The tailpipe was quiet." + ask, "On the same test, the crankcase was hissing.");
  assert.match(update.shop.answer!, /piston and cylinder/);
  assert.equal(update.owner.title, update.shop.answer);
  assert.equal(pair(start + ask, "Different cylinder now. Air escaped at the intake.").shop.answer, null);
});
test("zero voltage across an unloaded return cannot certify the return under load", () => {
  const note = "We measured 0.00 V across the blower return cable with the blower unplugged. The shop declared the cable good under load.";
  const question = " Does this prove the cable is good?";
  const { shop, owner } = pair(note + question);
  assert.equal(shop.answer, owner.title);
  assert.match(shop.explanation, /return cable while the circuit carries/);
  for (const invalid of [note.replace("0.00 V", "3.0 V"), note.replace("blower unplugged", "pump unplugged"),
    note.replace("0.00 V", "0.00 V or 2 V"), note.replace("We measured", "If we measured")]) {
    assert.notEqual(pair(invalid + question).shop.answer, shop.answer);
  }
});
test("a reported temperature comparison needs the measurement and its applicable interval", () => {
  const q = " Does that sign off the level?";
  const spec = "The manual specifies an ATF level check between 35 and 45 C. ";
  const { shop, owner } = pair(spec + "During the check the scan tool showed 23 C." + q);
  assert.equal(shop.answer, owner.title);
  assert.match(shop.explanation, /warm.*repeat/i);
  for (const tail of ["They assumed the scan tool showed 23 C.", "The scan tool showed 23 F.", "At the level check the scan tool showed 23 C and the fluid measured 51 C."]) {
    assert.notEqual(pair(spec + tail + q).shop.answer, shop.answer);
  }
});
test("brake readings retain the minimum point despite an optimistic average", () => {
  const note = "A disc marked 20 mm minimum. Our four measurements on the swept surface were 20.1, 20.2, 19.8 and 20.4 mm. The average seems fine. Does it meet the thickness limit?";
  const result = pair(note);
  assert.equal(result.owner.title, "Below minimum by 0.2 mm");
  assert.equal(result.shop.answer, result.owner.title);
  assert.notEqual(pair(note.replace("four measurements", "five measurements")).shop.answer, result.shop.answer);
});

test("a reported top-view change in direction invalidates a zero-angle sign-off on the same joint", () => {
  const ask = " Is 0° the actual rear universal joint angle?";
  const observation = "In the top view, the pinion shaft angles left of the driveshaft.";
  const good = pair(observation + ask);
  assert.equal(good.owner.title, good.shop.answer);
  assert.match(good.shop.explanation, /horizontal directions|included angle/i);
  for (const invalid of ["If the pinion shaft angles left of the driveshaft.", observation.replace("pinion", "output")]) {
    assert.notEqual(pair(invalid + ask).shop.answer, good.shop.answer);
  }
});
