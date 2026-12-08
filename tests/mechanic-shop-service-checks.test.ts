import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function review(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

test("compares transmission temperature and clearance with their own inclusive limits", () => {
  const fluid = "A fluid-level procedure requires a temperature window of 35 to 45 degrees C. A level check was performed at 62 degrees C. Which conclusion is supported?";
  const pack = "A clutch stack specification allows 0.70 to 0.95 mm clearance. The measured value is 1.05 mm. Which description fits?";
  for (const [inquiry, title] of [[fluid, "Repeat the level check in the specified temperature window"],
    [fluid.replace("62 degrees C", "35 degrees C"), "The fluid temperature meets the supplied condition"],
    [pack, "Clutch pack clearance is 0.1 mm above the maximum"], [pack.replace("1.05 mm", "0.95 mm"), "Clutch pack clearance meets the supplied interval"]]) {
    const { owner, shop } = review(inquiry);
    assert.equal(owner.title, title);
    assert.equal(shop.answer, title);
  }
  for (const invalid of [fluid.replace("62 degrees C", "62 degrees F"), fluid.replace("A level check", "A coolant level check"),
    pack.replace("The measured value", "A different clutch pack's measured value"), pack.replace("1.05 mm", "-1.05 mm"),
    pack.replace("Which description fits?", "Which clutch kit fits?")]) assert.equal(review(invalid).shop.answer, null);
});

test("completes missing measurements only for the referenced level check or clutch pack", () => {
  const pack = "Clutch pack clearance range 0.55 to 0.65 mm. Which description fits?";
  const fluid = "ATF level temperature range 30 to 42 C. Which conclusion is supported?";
  assert.equal(review(pack).shop.answer, null);
  assert.match(review(fluid).shop.explanation, /temperature at the level check/);
  assert.equal(review(fluid, "For that same level check, actual fluid temperature was 42 C.").shop.answer, "The fluid temperature meets the supplied condition");
  const result = review(pack, "For the same clutch pack, actual clearance was 0.50 mm.");
  assert.equal(result.owner.title, "Clutch pack clearance is 0.05 mm below the minimum");
  assert.equal(result.shop.answer, result.owner.title);
  assert.equal(review(pack, "For a different clutch pack, actual clearance was 0.50 mm.").shop.answer, null);
});

test("retains conditional starter arithmetic and binds confirmation to matching observations", () => {
  const inquiry = "While cranking, the battery positive post measures 10.9 V to the same reference as a starter feed stud at 10.1 V. How much voltage is lost between them?";
  const initial = review(inquiry);
  assert.equal(initial.shop.disposition, "ABSTAIN");
  assert.match(initial.shop.explanation, /differ by 0.8 V/);
  assert.match(initial.shop.explanation, /captured together/);
  assert.equal(review(inquiry.replace("10.1 V.", "10.1 V and the lights blinked at the same instant.")).shop.answer, null);
  const yes = "Both readings were captured together under that load.";
  const final = review(inquiry, yes);
  assert.equal(final.shop.answer, "Signed feed-path drop: 0.8 V");
  assert.equal(final.owner.title, final.shop.answer);
  assert.equal(review(inquiry.replace("10.1 V", "11.1 V"), yes).shop.answer, "Signed feed-path drop: -0.2 V");
  assert.equal(review(inquiry, "No, one reading was taken at rest.").shop.answer, null);
  assert.equal(review(inquiry.replace("the same reference", "different references"), yes).shop.answer, null);
  assert.equal(review(inquiry.replace("10.1 V", "10.1 V yesterday"), yes).shop.answer, null);
});

test("both agents bind first-person clearance readings to the named pack", () => {
  const inquiry = "Our clutch stack requires 0.85 to 1.05 mm clearance. We measured 0.79 mm at the pack. Is it within range?";
  const { owner, shop } = review(inquiry);
  assert.equal(shop.answer, "Clutch pack clearance is 0.06 mm below the minimum");
  assert.equal(owner.title, shop.answer);
  const boundary = review(inquiry.replace("0.79 mm", "1.05 mm"));
  assert.equal(boundary.shop.answer, "Clutch pack clearance meets the supplied interval");
  for (const changed of ["a different pack", "the brake drum"]) {
    const wrong = review(inquiry.replace("at the pack", "at " + changed));
    assert.equal(wrong.shop.answer, null);
    assert.doesNotMatch(wrong.owner.title, /below the minimum|meets the supplied interval/);
  }
});

test("signed loaded component loss transfers across circuits, units and reading order on both entry points", () => {
  const pump = "With the washer pump running, the fuse load side reads 11950 mV and its line side reads 12.31 V, both relative to battery negative at the same instant.";
  const contact = "Under steady load, relative to chassis ground, simultaneous readings are 12.03 V at the switch input and 12.21 V at its output.";
  for (const [inquiry, expected] of [
    [pump + " How much voltage was lost across the fuse?", "Signed fuse drop: 0.36 V"],
    [pump.replace("11950 mV", "12310 mV") + " What is the voltage drop across the fuse?", "Signed fuse drop: 0 V"],
    [contact + " What was the voltage drop across the switch contacts?", "Signed switch drop: -0.18 V"],
  ]) {
    const { owner, shop } = review(inquiry);
    assert.equal(owner.title, expected);
    assert.equal(shop.answer, expected);
    assert.equal(owner.detail, shop.explanation);
  }
});

test("asks for only the missing terminal and completes a same-sample reply", () => {
  const input = "With the washer pump running, the fuse input measures 12.4 V relative to battery negative. What is the voltage drop across the fuse?";
  const output = input.replace("fuse input", "fuse output");
  for (const [inquiry, next, question, expected] of [
    [input, "11.95 V", /fuse output terminal voltage/, "Signed fuse drop: 0.45 V"],
    [output, "In that same sample, its input measures 12.52 V relative to battery negative.", /fuse power input voltage/, "Signed fuse drop: 0.12 V"],
  ] as const) {
    const initial = review(inquiry);
    assert.match(initial.owner.question ?? "", question);
    assert.match(initial.shop.explanation, question);
    const completed = review(inquiry, next);
    assert.equal(completed.owner.title, expected);
    assert.equal(completed.shop.answer, expected);
  }
  for (const next of ["Later the output was 11.95 V.", "The relay output was 11.95 V.", "Its input was 11.95 V.",
    "Its output was 11.95 V relative to chassis ground.", "12 MV", "The specified output is 12 V."]) {
    const { owner, shop } = review(input, next);
    assert.equal(shop.answer, null, next);
    assert.doesNotMatch(owner.title, /^Signed fuse drop:/, next);
  }
});

test("component drop needs two distinct measured terminals in one referenced loaded sample", () => {
  const pair = "Under load, relative to battery negative, simultaneous readings are 12.4 V at the relay input and 11.8 V at its switched output.";
  const ask = " What is the voltage drop across the relay contacts?";
  for (const changed of [
    pair.replace("Under load, ", "Under no load, "), pair.replace("relative to battery negative, ", ""),
    pair.replace("simultaneous readings are ", ""), pair.replace("its switched output", "the fuse output"),
    pair.replace("its switched output", "its input"), pair.replace("11.8 V", "230 V"),
    pair.replace("11.8 V", "estimated 11.8 V"), pair.replace("its switched output", "its switched output yesterday"),
    pair.replace("its switched output", "its switched output relative to chassis ground"),
    pair.replace("the relay input", "the relay coil"), pair.replace("Under load", "On the PWM circuit under load"),
  ]) {
    const { owner, shop } = review(changed + ask);
    assert.equal(shop.answer, null, changed);
    assert.doesNotMatch(owner.title, /^Signed relay drop:/, changed);
  }
  const withoutTime = pair.replace("simultaneous readings are ", "") + ask;
  const withoutReference = pair.replace("relative to battery negative, ", "") + ask;
  const withoutLoad = pair.replace("Under load, ", "") + ask;
  for (const [inquiry, question, next] of [
    [withoutTime, /same instant/, "Yes."], [withoutReference, /common reference/, "Battery negative."],
    [withoutLoad, /load operating/, "The load was operating."],
  ] as const) {
    assert.match(review(inquiry).owner.question ?? "", question, inquiry);
    const { owner, shop } = review(inquiry, next);
    assert.equal(shop.answer, "Signed relay drop: 0.6 V", inquiry);
    assert.equal(owner.title, shop.answer, inquiry);
  }
});

test("owner resolves reference and timing over successive turns and both agents accept a fresh complete capture", () => {
  const initial = "Under load, the switch input reads 12.2 V and its output reads 11.9 V. What is the voltage drop across the switch?";
  const turns = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: initial, observations: ["Battery negative.", "Yes."], evidence: [], fitment: [] });
  assert.match(turns[0].replies[0].question ?? "", /common reference/);
  assert.match(turns[1].replies[0].question ?? "", /same instant/);
  assert.equal(turns[2].replies[0].title, "Signed switch drop: 0.3 V");
  const fresh = "With the wiper motor running, relative to battery negative, simultaneous readings are 13 V at the switch input and 12.8 V at its output.";
  const result = review(initial, fresh);
  assert.equal(result.shop.answer, "Signed switch drop: 0.2 V");
  assert.equal(result.owner.title, result.shop.answer);
});
