import assert from "node:assert/strict";
import test from "node:test";
import { examPrompt } from "../modules/benchmarking/domain/ase-exam-baseline";
import { engineeringInquiry, reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "../modules/mechanic-intelligence/domain/diagnostic-investigation";

function review(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const partner = reviewEngineeringInquiry(engineeringInquiry.parse({ mode: "ENGINEERING_INQUIRY", inquiry, followUp }));
  assert.equal(partner.providerRequests, 0);
  return { owner, shop: partner.result };
}

test("readiness preserves completion, support and monitor identity", () => {
  for (const [status, answer] of [
    ["supported but incomplete", "The monitor has yet to finish"],
    ["complete", "The monitor has completed"],
    ["not supported", "The monitor is reported as unsupported"],
  ]) {
    const { owner, shop } = review(`My scanner says the catalyst monitor is ${status}. Did the catalyst fail?`);
    assert.equal(owner.title, answer);
    assert.equal(shop.answer, answer);
    assert.ok(shop.disposition === "ANSWERED" && shop.sources?.some(s => s.href.includes("epa.gov")));
  }
  for (const report of ["The catalyst monitor might be incomplete", "The catalyst monitor is ready or not ready",
    "The EVAP monitor is reported as incomplete", "The catalyst monitor was incomplete. A different scan shows it as ready"]) {
    assert.equal(review(report + ". Did the catalyst fail?").shop.answer, null);
  }
  const missing = review(examPrompt({ stem: "Which conclusion is justified?", choices:
    ["My catalyst monitor is incomplete", "The monitor has yet to finish", "The catalyst failed", "The catalyst passed"] }));
  assert.equal(missing.owner.examChoice, undefined);
  assert.equal(missing.shop.answer, null);
});

test("the requested time selects the stored or live observation independently of sentence order", () => {
  const frame = "The freeze frame shows engine speed of 2210 rpm.";
  const live = "Live data reports engine speed of 790 rpm.";
  for (const report of [frame + " " + live, live + " " + frame]) {
    for (const [ask, answer] of [["What was the engine speed when the fault was logged?", "2210 rpm"], ["What is the engine speed now?", "790 rpm"]]) {
      const { owner, shop } = review(report + " " + ask);
      assert.equal(owner.title, answer);
      assert.equal(shop.answer, answer);
      assert.equal(owner.detail, shop.explanation);
    }
  }
  const initial = frame + " What is the current coolant temperature?";
  const missing = review(initial);
  assert.match(missing.owner.question ?? "", /coolant temperature.*live data/);
  assert.equal(missing.shop.answer, null);
  const filled = review(initial, "Live data shows coolant temperature of 89 °C.");
  assert.equal(filled.owner.title, "89 °C");
  assert.equal(filled.shop.answer, filled.owner.title);
  for (const other of ["The freeze frame shows coolant temperature of 89 °C.", "Yesterday live data showed coolant temperature of 89 °C.",
    "Live data shows coolant temperature of 89 mph.", "Live data shows vehicle speed of 89 mph."]) {
    assert.equal(review(initial, other).shop.answer, null);
  }
  assert.equal(review(frame + " " + frame.replace("2210", "1200") + " What was the engine speed when the fault was logged?").shop.answer, null);
});

test("record identification requires a positive question about the fault event", () => {
  const ask = "Which record shows engine conditions when the fault was detected?";
  assert.equal(review(ask).shop.answer, "Freeze-frame data");
  for (const unsupported of [ask.replace("shows", "does not show"), ask.replace("when the fault was detected", "right now"),
    ask.replace("detected?", "detected and proves the pump failed?")]) {
    const { owner, shop } = review(unsupported);
    assert.notEqual(owner.title, "Freeze-frame data");
    assert.equal(shop.answer, null);
  }
});

test("a fault-specific request uses only the freeze frame associated with that code", () => {
  const reports = "The freeze frame for P0301 shows vehicle speed of 7 mph. The freeze frame for P0171 shows vehicle speed of 55 mph. ";
  const matched = review(reports + "What was the vehicle speed when P0171 was set?");
  assert.equal(matched.shop.answer, "55 mph");
  assert.equal(matched.owner.title, matched.shop.answer);
  assert.match(matched.shop.explanation, /P0171/);
  const ambiguous = reports + "What was the vehicle speed when the fault was set?";
  assert.equal(review(ambiguous).shop.answer, null);
  const resolved = review(ambiguous, "Use the freeze frame for P0301.");
  assert.equal(resolved.owner.title, "7 mph");
  assert.equal(resolved.shop.answer, resolved.owner.title);
  const absent = review(reports + "What was the vehicle speed when P0420 was set?");
  assert.equal(absent.shop.answer, null);
  assert.match(absent.owner.question ?? "", /freeze frame for P0420/);
});

test("EVAP readiness cannot establish valve sealing, and a power-first retest needs the specified conditions", () => {
  const monitor = review("The EVAP monitor is complete. Did the purge valve seal?");
  assert.equal(monitor.shop.answer, null);
  assert.match(monitor.owner.question ?? "", /isolated valve/);
  const spec = "The EVAP vent valve must seal when unpowered.";
  const ask = " Did the valve pass the sealing test?";
  const actual = "With power off, no air passes through the isolated vent valve";
  const initial = spec + " " + actual + "." + ask;
  const missing = review(initial);
  assert.equal(missing.shop.answer, null);
  assert.match(missing.owner.question ?? "", /pressure or vacuum/);
  const follow = "For the same valve test, " + actual + " under the prescribed test conditions.";
  const resolved = review(initial, follow);
  assert.equal(resolved.shop.answer, "It met the stated sealing check");
  assert.equal(resolved.owner.title, resolved.shop.answer);
  for (const changed of [follow.replace("With power off", "With power on"), follow.replace("vent valve", "purge valve"),
    follow.replace("isolated vent valve", "vent valve"), follow.replace("power off", "a command to turn power off")]) {
    assert.equal(review(initial, changed).shop.answer, null);
  }
});
