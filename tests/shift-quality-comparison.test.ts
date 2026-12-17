import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const complaint = "My 2-3 shift feels firmer after the shop raised the pressure command. Did the pressure actually rise?";
const up = "Matched 2-3 shifts: line pressure target went from 5 bar to 7 bar";
const tracking = ". Did the pressure follow the command?";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(shop.result.answer, owner.title);
  return { owner, ...shop.result };
}

test("separates a command, a physical pressure response and shift timing", () => {
  const independent = evaluate(up + " and the shift felt firmer" + tracking);
  assert.equal(independent.answer, null);
  assert.match(independent.owner.question ?? "", /main-line gauge/);
  assert.match(evaluate(up + " and main-line gauge went from 450 kPa to 5 bar" + tracking).explanation, /requested direction/);
  assert.match(evaluate(up + tracking, "For those same shifts, main-line gauge went from 500 kPa to 0.5 MPa.").answer ?? "", /stayed level/);
  assert.match(evaluate(up + " and main-line gauge went from 5 bar to 4.9 bar" + tracking).answer ?? "", /opposite/);
  assert.match(evaluate("Matched shifts: the shift felt softer and measured shift time went from 600 ms to 0.6 s. What changed?").answer ?? "", /unchanged/);
  assert.equal(evaluate("Matched shifts: the shift felt softer and measured shift time went from 600 ms to 520 ms. Did the pressure actually rise?").answer, null);
  assert.equal(evaluate(up.replace("line pressure target", "pressure target") + " and main-line gauge went from 5 bar to 6 bar" + tracking).answer, null);
});

test("requires matching conditions and keeps other pressure channels out", () => {
  for (const field of ["the clutch tap went from 5 bar to 7 bar", "the virtual main-line gauge went from 5 bar to 7 bar",
    "solenoid duty increased", "main-line gauge went from 500 mPa to 0.7 MPa", "main-line gauge fell from 5 bar to 7 bar"]) {
    assert.equal(evaluate(up + " and " + field + tracking).answer, null, field);
  }
  const mismatched = up.replace("Matched", "Unmatched") + " and main-line gauge went from 5 bar to 6 bar" + tracking;
  assert.equal(evaluate(mismatched).answer, null);
  assert.equal(evaluate(mismatched, "For those same matched shifts, the shift felt firmer.").answer, null);
  assert.equal(evaluate(complaint, "On another car the main-line gauge went from 5 bar to 7 bar.").answer, null);
  assert.match(evaluate(complaint, "I don't have the gauge readings.").owner.detail, /which shift/);
});

test("carries a tentative comparison across owner turns until its conditions are confirmed", () => {
  const messages = [complaint, "The main-line gauge went from 500 kPa to 6.4 bar."];
  assert.match(replayMechanicConversation(messages, {})!.guidance.title, /Match the two shifts/);
  assert.equal(replayMechanicConversation([...messages, "Same shift phase, same load and same temperature."], {})!.guidance.title, "Measured main-line pressure rose");
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(task => task.id === "A2.A.23");
  assert.equal(task?.evidence?.id, "matched-shift-feel-command-and-response");
  assert.ok(task?.supportingEvidence?.some(e => e.id === "transmission-line-pressure-command-and-gauge"));
});
