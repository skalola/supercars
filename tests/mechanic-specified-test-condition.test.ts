import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function both(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  return { owner, shop: shop.result };
}

function answered(inquiry: string, answer: string, followUp?: string) {
  const { owner, shop } = both(inquiry, followUp);
  assert.equal(owner.title, answer, inquiry);
  assert.equal(shop.answer, answer, inquiry);
  return owner;
}

test("compares reported oil temperature and speed without inferring a pressure limit", () => {
  const spec = "The oil pressure check calls for oil at 90 °C and 2,500 rpm.";
  const ask = "Can I use this reading?";
  const valid = spec + " I recorded 35 psi with oil at 194 °F at 2,500 rpm. " + ask;
  answered(valid, "The reading meets the stated test conditions");
  for (const changed of [valid.replace("194 °F", "175 °F"), valid.replace("at 2,500 rpm.", "at idle.")]) {
    answered(changed, "Oil pressure at the specified temperature and speed");
  }
  const zero = valid.replace("35 psi", "0 psi");
  assert.equal(both(zero).owner.urgency, "IMMEDIATE");
  assert.match(both(zero).shop.answer ?? "", /Stop safely/);
  for (const unclear of [valid.replace("oil at 194", "coolant at 194"), valid.replace("35 psi", "35 volts"),
    valid.replace("I recorded", "I might have recorded"), valid.replace(ask, "Has the pump failed?")]) {
    assert.equal(both(unclear).shop.answer, null);
  }
});

test("compares the requested actuator with its own independent or directly observed position", () => {
  const check = "I commanded the wastegate to 25%. We saw the wastegate hold at 75%. What can we conclude?";
  answered(check, "Actual wastegate position differs from its request");
  answered(check.replace("75%", "25%"), "Actual wastegate position matches its request");
  answered(check.replace("What can we conclude?", "How far apart are they in percentage points?"), "50 percentage points");
  for (const bad of [check.replace("75%", "105%"), check.replace("saw the wastegate", "saw the throttle"),
    check.replace("We saw", "Yesterday we saw"), check.replace("We saw the wastegate hold", "The requested channel reads"),
    check.replace("What can we conclude?", "Which part should I replace?")]) assert.equal(both(bad).shop.answer, null);
});

test("requires isolation, actual power and a valid no-flow test before calling a valve sealed", () => {
  const spec = "The purge valve must seal when energized.";
  const ask = "Which result is supported?";
  const inquiry = spec + " Flow continues through the isolated purge valve with power off. " + ask;
  assert.equal(both(inquiry).shop.answer, null);
  answered(inquiry, "It failed the stated sealing check", "For the same valve test, flow continues through the isolated purge valve with power on.");
  const correct = inquiry.replace("power off", "power on");
  answered(correct, "It failed the stated sealing check");
  assert.equal(both(correct.replace("the isolated purge", "the purge")).shop.answer, null);
  const noFlow = correct.replace("Flow continues", "No flow");
  assert.equal(both(noFlow).shop.answer, null);
  answered(noFlow.replace("power on.", "power on under the specified test conditions."), "It met the stated sealing check");
  for (const bad of [correct.replace("isolated purge", "isolated vent"), correct.replace("power on.", "a command to turn power on."),
    correct.replace("Flow continues", "Flow might continue"), correct.replace(ask, "Has the monitor completed?")]) {
    assert.equal(both(bad).shop.answer, null);
  }
});

test("accepts matched new observations after requesting the actual mechanism or oil conditions", () => {
  const door = "The controller requests the blend door at 65%. A video of the scan-tool target shows 65%. What does the evidence establish?";
  assert.equal(both(door).shop.disposition, "ABSTAIN");
  answered(door, "Actual door position differs from its request", "During that command, I saw the door stay at 25%.");
  for (const follow of ["Yesterday I saw the door stay at 25%.", "During that command, I saw the throttle stay at 25%.",
    "For the same valve test, flow continues through the isolated purge valve with power off."]) {
    assert.equal(both(door, follow).shop.answer, null);
  }
  const oil = "The oil pressure test requires oil at 85 C at 1,800 rpm. The gauge reads 32 psi with coolant at 85 C at 1,800 rpm. Can I use this reading?";
  answered(oil, "The reading meets the stated test conditions", "For the same oil pressure test, the gauge reads 31 psi with oil at 85 C at 1,800 rpm.");
});
