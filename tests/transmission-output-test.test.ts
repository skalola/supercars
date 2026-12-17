import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(shop.result.answer, owner.title);
  return { owner, ...shop.result };
}
const select = "Which bidirectional test should the shop run on my transmission?";
const accepted = "The TCC apply output test was accepted.";
const pressure = "The line pressure increase test was accepted.";
const response = " Did the clutch respond?";

test("selects a supported output by its purpose and names independent feedback", () => {
  assert.match(evaluate(select).owner.question ?? "", /pressure or converter lockup/);
  assert.match(evaluate(select, "I want to check converter lockup.").explanation, /engine and turbine speeds/);
  assert.match(evaluate("How can the shop use a scan tool to check converter lockup?").answer ?? "", /measured slip/);
  assert.match(evaluate("Which bidirectional test should the shop use to check transmission line pressure?").explanation, /physical main-line gauge/);
  assert.match(evaluate("Can my basic code reader run the line pressure output test?").explanation, /tool’s coverage/);
  const mapped = aseTaskCoverage().topics.flatMap(s => s.tasks).find(t => t.id === "A2.A.24");
  assert.equal(mapped?.evidence?.id, "transmission-output-control-independent-feedback");
  assert.ok(mapped?.supportingEvidence?.some(e => e.id === "transmission-line-pressure-command-and-gauge"));
});

test("requires the independent channel and an accepted test at matched conditions", () => {
  assert.equal(evaluate(accepted + " The scan tool shows commanded ON." + response).answer, null);
  assert.equal(evaluate(pressure + " The solenoid clicked. Did the pressure respond?").answer, null);
  const slip = "During that same test, measured TCC slip went from -200 rpm to -30 rpm.";
  assert.match(evaluate(accepted + " " + slip + response).owner.question ?? "", /gear and load/);
  assert.match(evaluate(accepted + " " + slip + response, "Same command, same gear and load.").answer ?? "", /magnitude fell/);
  const gauge = "During that same test, the main-line gauge went from 6 bar to 500 kPa.";
  assert.match(evaluate(pressure + " " + gauge + " Did the pressure respond?").explanation, /did not move in the requested direction/);
  assert.equal(evaluate(pressure + " " + gauge + response).answer, null);
  assert.equal(evaluate(pressure + " " + gauge + " Is the solenoid bad?").answer, null);
  assert.equal(evaluate(pressure + " " + gauge.replace("500 kPa", "500 mPa")).answer, null);
  assert.equal(evaluate(accepted + response, "On another drive measured TCC slip went from 200 rpm to 30 rpm.").answer, null);
});

test("preserves a blocked test, mismatched command and rejected selection", () => {
  assert.match(evaluate("The TCC apply output test was inhibited." + response).owner.question ?? "", /enable condition/);
  assert.match(evaluate("The TCC apply output test was inhibited." + response, "The scanner said fluid temperature was outside the permitted range.").explanation, /no component response/);
  assert.equal(evaluate("My scanner says the TCC output test is unsupported. Is the clutch bad?").answer, null);
  const mismatch = accepted + " The scan tool shows commanded OFF." + response;
  assert.match(evaluate(mismatch).owner.title, /Confirm the active command/);
  assert.match(evaluate(mismatch, "At the measurement the active command was on.").owner.question ?? "", /measured converter slip/);
  assert.equal(evaluate("Which bidirectional test should the shop use to check my brakes?").answer, null);
  assert.equal(evaluate(accepted + " Can I drive home?").answer, null);
});

test("owner can progress from selecting an output to interpreting its measurement", () => {
  const final = replayMechanicConversation([select, "I want to check converter lockup.", accepted,
    "During that same test at steady gear and load, measured TCC slip went from 200 rpm to 30 rpm."], {})!.guidance;
  assert.equal(final.title, "Measured converter slip magnitude fell");
});
