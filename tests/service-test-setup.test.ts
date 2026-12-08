import assert from "node:assert/strict";
import test from "node:test";
import { serviceTestSetup } from "../modules/mechanic-intelligence/domain/service-test-setup";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";

const spec = "the fill sheet for this gearbox specifies checking the level at 40-50 °c with the engine idling";
const reading = "we checked the fluid level at 104 °f";
const ask = "can this check clear the fluid level?";
const input = spec + ". " + reading + ". " + ask;

test("an inclusive temperature boundary does not supply a missing engine state", () => {
  for (const note of [spec + ". " + reading, reading + ". " + spec]) {
    assert.match(serviceTestSetup(note, ask)!.question!, /engine state/);
    assert.match(serviceTestSetup(note, ask, ["at that check, the engine was off"])!.detail, /engine off.*engine idling/);
    assert.equal(serviceTestSetup(note, ask, ["with the engine idling"])!.title, "The stated test conditions matched");
    assert.equal(serviceTestSetup(note, ask, ["at 48 °c"]), undefined);
  }
});

test("a hypothetical, second reading or contradictory observation cannot validate a check", () => {
  const complete = reading + " with the engine idling";
  for (const note of [
    spec + ". if " + complete, spec + ". " + complete + ". " + complete,
    spec + ". " + reading + " with the engine idling and with the engine off",
    spec + ". we checked the coolant level at 44 °c with the engine idling",
    spec + " and on a level surface. " + complete,
    "the compressor pressure test requires the engine off. we ran the compressor pressure test at 1200 rpm with the engine off",
    "the compressor pressure test requires the engine off. we will run the compressor pressure test with the engine off",
  ]) assert.equal(serviceTestSetup(note, ask), undefined, note);
});

test("joint play uses the supplied maximum only once support at the specified point is established", () => {
  const limit = "the service sheet gives a 0.4 mm maximum with the lower arm supported at the specified point";
  const report = "the lower ball joint showed 0.4 mm axial play with the lower control arm supported";
  const note = limit + ". " + report;
  assert.match(serviceTestSetup(note, "is it acceptable?")!.question!, /suspension support/);
  assert.match(serviceTestSetup(note, "is it acceptable?", ["with the lower arm supported at the indicated point"])!.title, /meets the supplied maximum/);
  assert.match(serviceTestSetup(note.replace("showed 0.4","showed 0.5"), "is it acceptable?", ["with the lower arm supported at the indicated point"])!.title, /exceeds/);
});

test("both entry points accept a bounded follow-up on an incomplete test", () => {
  const followUp = "During the same check, with the engine idling.";
  const partner = reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY", inquiry: input, followUp});
  assert.equal(partner.result.answer, "The stated test conditions matched");
  assert.equal(partner.providerRequests, 0);
  const owner = replayConsumerDiagnosticCase({make:"unknown",generation:"unknown",system:"unknown",powertrain:"UNKNOWN",symptom:input,observations:[followUp],evidence:[],fitment:[]});
  assert.equal(owner.at(-1)!.replies[0].title, partner.result.answer);
});

test("a different named test can only be replaced by a record naming the requested test", () => {
  const note = "the coolant fan check requires the engine off. we performed the fuel pump check with the engine off";
  const ask = "does the test meet the conditions?";
  assert.match(serviceTestSetup(note, ask)!.question!, /coolant fan check/);
  assert.equal(serviceTestSetup(note, ask, ["engine off"]), undefined);
  assert.equal(serviceTestSetup(note, ask, ["we completed the coolant fan check with the engine off"])!.title, "The stated test conditions matched");
});
