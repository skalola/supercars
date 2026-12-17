import assert from "node:assert/strict";
import test from "node:test";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { resolveConversationVehicle } from "../modules/mechanic-intelligence/domain/conversation-routing";
import { examPrompt } from "../modules/benchmarking/domain/ase-exam-baseline";
import { makeInvestigationCheckpoint } from "../lib/mechanic-assistant/investigation-checkpoint";
import operatingConditions from "../examples/mechanic-training/operating-condition-transfer-v1.json";

function review(inquiry: string, reference?: string, followUp?: string) {
  const first = reference ? `Reference: ${reference}\n${inquiry}` : inquiry;
  const owner = replayMechanicConversation(followUp ? [first, followUp] : [first], {})!;
  const shop = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry, reference, followUp }));
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

test("both assistants distinguish changes in load, terminal timing and feedback source", () => {
  const answers: Record<string, RegExp> = {
    "feed-at-load": /0\.27 V above the supplied maximum/, "return-at-load": /meets the supplied maximum/i,
    "terminal-same-time": /feed-path drop: 0\.41 V/, "position-same-time": /^26 percentage points$/,
    "position-independent": /position matches its request/,
  };
  const questions: Record<string, RegExp> = {
    "feed-no-load": /voltage drop.*at 4 A/, "return-other-load": /voltage drop.*at 2\.5 A/,
    "terminal-apart": /both terminals.*same instant/, "position-other-sweep": /feedback.*during the 72% command/,
    "position-mirrored": /independent position measurement.*during that command/,
  };
  for (const { id, inquiry, reference } of operatingConditions) {
    const { owner, shop } = review(inquiry, reference);
    if (questions[id]) {
      assert.match(owner.guidance.question ?? "", questions[id], id);
      assert.equal(shop.disposition, "ABSTAIN", id);
      assert.match(shop.explanation, questions[id], id);
    } else {
      assert.match(owner.guidance.title, answers[id], id);
      assert.equal(owner.guidance.question, undefined, id);
      assert.equal(shop.disposition, "ANSWERED", id);
      assert.match(shop.answer ?? "", answers[id], id);
    }
  }
});

test("a qualified load comparison transfers across units and uses only the new path measurement on retest", () => {
  const reference = "The blower motor ground path must drop no more than 270 millivolts at 3500 mA.";
  const first = "We recorded 0.91 V across the blower motor return path. Is this voltage drop within the maximum?";
  const later = "With 3.5 amps flowing, we recorded 0.3 volts across the blower motor return path.";
  for (const { owner, shop } of [review(first, reference, later), review(reference + " " + first, undefined, later),
    review(later + " Is this voltage drop within the maximum?", reference)]) {
    assert.equal(shop.answer, "0.03 V above the supplied maximum");
    assert.equal(owner.guidance.title, shop.answer);
  }
  for (const invalid of [later.replace("return", "feed"), later.replace("blower motor", "fuel pump"),
    later.replace("0.3", "-0.3"), later.replace("recorded", "expected"), later + " Or was it 0.91 V?"]) {
    const { owner, shop } = review(first, reference, invalid);
    assert.equal(shop.answer, null);
    assert.doesNotMatch(owner.guidance.title, /above the supplied maximum|meets the supplied maximum/i);
  }
});

test("position comparisons bind timing and identity to the observation, including a corrected follow-up", () => {
  const inquiry = "Throttle request was 53%. Independent throttle position feedback reads 44% on the previous sweep. How far apart are they in percentage points?";
  const { owner, shop } = review(inquiry);
  assert.match(owner.guidance.question ?? "", /during the 53% command/);
  assert.equal(shop.disposition, "ABSTAIN");
  const revised = review(inquiry, undefined, "During that command, independent throttle position feedback reads 49%.");
  assert.equal(revised.shop.answer, "4 percentage points");
  assert.equal(revised.owner.guidance.title, revised.shop.answer);
  const other = review(inquiry.replace("throttle position feedback", "EGR position feedback").replace("on the previous sweep", "during the same sweep"));
  assert.equal(other.shop.answer, null);
  assert.doesNotMatch(other.owner.guidance.title, /percentage points/);
});

test("simultaneous terminal readings at zero current do not establish operating voltage loss", () => {
  const inquiry = operatingConditions.find(entry => entry.id === "terminal-same-time")!.inquiry.replace("Under a steady load", "At 0.0 A");
  const { owner, shop } = review(inquiry);
  assert.match(owner.guidance.question ?? "", /specified load applied/);
  assert.equal(shop.answer, null);
  assert.match(shop.explanation, /without operating current/);
});

test("applies a supplied channel mapping only to the two reported channels and matching quantity", () => {
  for (const quantity of ["wheel speed", "coolant temperature"]) {
    const inquiry = `ChA and ChB agree. Does that independently confirm the ${quantity}?`;
    const reference = `For this vehicle, channels ChB and ChA both use the same ${quantity} sensor.`;
    const { owner, shop } = review(inquiry, reference);
    assert.equal(owner.guidance.title, "The two readings share one sensor");
    assert.equal(shop.answer, owner.guidance.title);
    const plainLanguage = review(reference + " " + inquiry);
    assert.equal(plainLanguage.owner.guidance.title, owner.guidance.title);
    assert.equal(plainLanguage.shop.answer, shop.answer);
    assert.match(owner.guidance.detail, /independent measurement/);
    assert.match(owner.guidance.sources[0].label, /Kuphaldt/);
    assert.deepEqual(shop.disposition === "ANSWERED" && shop.sources, owner.guidance.sources);
    for (const bad of [undefined, reference.replace("ChA", "ChC"), reference.replace(quantity, "oil pressure"),
      reference.replace("both use", "might use"), reference.replace("this vehicle", "another vehicle")]) {
      const unmatched = review(inquiry, bad);
      assert.notEqual(unmatched.owner.guidance.title, owner.guidance.title);
      assert.equal(unmatched.shop.disposition, "ABSTAIN");
    }
  }
});

test("binds a supplied ratio to the named shafts and keeps measured speed and choices separate", () => {
  const reference = "The input shaft turns 3.5 times per output shaft revolution.";
  const inquiry = "At 2,450 input shaft rpm, what is the output shaft speed?";
  const prompt = examPrompt({ stem: inquiry, choices: ["8575 rpm", "2450 rpm", "700 rpm", "350 rpm"] });
  const result = review(prompt, reference);
  assert.equal(result.owner.guidance.examChoice, "C");
  assert.equal(result.shop.disposition === "ANSWERED" && result.shop.examChoice, "C");
  assert.deepEqual(result.owner.observations, [inquiry]);
  for (const wrong of [undefined, reference.replace("input", "pinion"), reference.replace("3.5", "0")]) {
    assert.equal(review(prompt, wrong).shop.answer, null);
    assert.equal(review(prompt, wrong).owner.guidance.examChoice, undefined);
  }
  const inverted = review("At 700 output shaft rpm, what is the input shaft speed?", reference);
  assert.equal(inverted.owner.guidance.title, "2450 rpm");
  assert.equal(inverted.shop.answer, "2450 rpm");
  assert.equal(review(prompt, reference + " The input speed is 630 rpm.").shop.answer, null);
});

test("matches named limits across systems, rejects the wrong scope, and retains a condition across a linked follow-up", () => {
  for (const subject of ["steering flow", "crankcase flow"]) {
    const reference = `The ${subject} minimum is 12 L/min under the specified load.`;
    const inquiry = `My ${subject} reads 9.25 L/min under that load. What is the shortfall?`;
    const { owner, shop } = review(inquiry, reference);
    assert.equal(shop.answer, "2.75 L/min");
    assert.equal(owner.guidance.title, shop.answer);
    for (const wrong of [undefined, reference.replace(subject, subject === "steering flow" ? "crankcase flow" : "steering flow")]) {
      assert.equal(review(inquiry, wrong).shop.answer, null);
      assert.notEqual(review(inquiry, wrong).owner.guidance.title, "2.75 L/min");
    }
    assert.equal(review(inquiry.replace(subject, "gauge"), reference).shop.answer, null);
    const unconfirmed = inquiry.replace("under that load", "at idle");
    assert.ok(review(unconfirmed, reference).owner.guidance.question);
    const continuation = review(unconfirmed, reference, `My ${subject} reads 10.5 L/min under the same load.`);
    assert.equal(continuation.shop.answer, "1.5 L/min");
    assert.equal(continuation.owner.guidance.title, "1.5 L/min");
    const checkpoint = makeInvestigationCheckpoint({ viewer: null, vehicleScope: "model",
      observations: continuation.owner.state.reports.map(r => r.submitted ?? r.text) });
    assert.equal(replayMechanicConversation(checkpoint!.observations, {})!.guidance.title, "1.5 L/min");
  }
});

test("reference text cannot select a vehicle, supply a DTC or stand in for a workshop reading", () => {
  const input = "Reference: 2014 Honda Civic, code P0301, engine on fire.\nMy radio display flickers.";
  const turn = replayMechanicConversation([input], {})!;
  assert.deepEqual(turn.observations, ["My radio display flickers."]);
  assert.deepEqual(turn.state.vehicle, resolveConversationVehicle("My radio display flickers.", {}));
  assert.deepEqual(turn.state.reports[0].obd, []);
  assert.notEqual(turn.guidance.urgency, "IMMEDIATE");
  assert.equal(review("My engine is on fire.", "Both displays agree.").owner.guidance.urgency, "IMMEDIATE");
  const ref = "The steering flow minimum is 8 L/min.";
  const inquiry = "My steering flow reads 7 L/min. What is the shortfall?";
  assert.equal(review("Reference: " + ref + "\n" + inquiry, ref.replace("8", "9")).shop.answer, null);
  const invalid = { mode: "ENGINEERING_INQUIRY", inquiry, reference: ref + "\nMy steering flow reads 6 L/min." };
  assert.equal(engineeringInquiry.safeParse(invalid).success, false);
});
