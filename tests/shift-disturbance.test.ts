import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const held = "During the jolt, commanded gear stayed in third and the measured shaft ratio stayed steady";
const shift = "During the bump, an upshift was commanded and the measured shaft ratio reached the new gear in ";
const opening = "My automatic jerks like a hard shift. Is it the gearbox?";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(shop.result.answer, owner.title);
  return { owner, ...shop.result };
}

test("uses separate engine and transmission evidence on the same recorded disturbance", () => {
  assert.match(evaluate(held + " and the live misfire count went from 8 to 11.").answer ?? "", /Check the misfire/);
  assert.match(evaluate(held + " and traction control requested torque reduction.").answer ?? "", /traction-control/);
  assert.match(evaluate(shift + "710 ms (max 0.7 s) and the misfire counter increased.").answer ?? "", /both/);
  assert.match(evaluate(shift + "700 ms (max 0.7 s) and the TCM requested torque reduction.").explanation, /part of shift control/);
  assert.match(evaluate(shift + "700 ms (max 0.7 s) and the misfire counter increased.").answer ?? "", /on-time shift/);
  const flat = evaluate(held + " and the misfire counter went from 5 to 5.");
  assert.equal(flat.answer, null);
  assert.match(flat.owner.question ?? "", /stayed flat/);
  assert.equal(evaluate(held + " and the misfire counter went from 5 to 0.").answer, null);
});

test("requires applicable timing, consistent gear evidence and a matched event", () => {
  const untimed = shift + "710 ms.";
  assert.equal(evaluate(untimed).answer, null);
  assert.match(evaluate(untimed).owner.question ?? "", /maximum/);
  assert.match(evaluate(untimed, "During that same jolt, the service maximum was 0.7 s.").answer ?? "", /delayed/);
  assert.equal(evaluate(untimed, "On another drive the service maximum was 0.7 s.").answer, null);
  assert.match(evaluate(held + " and an upshift was commanded.").owner.title, /Confirm/);
  assert.equal(evaluate("During the jolt, an upshift was commanded and engine torque dipped.").answer, null);
  assert.equal(evaluate(held + ". Is it the gearbox?", "Yesterday the misfire counter increased.").answer, null);
  assert.equal(evaluate("My CVT shudders. Is it the gearbox?").answer, null);
  assert.equal(evaluate(shift + "710 ms (max 0.7 s). Can I drive home?").answer, null);
});

test("an owner can give driving conditions without scan data or a code", () => {
  const owner = replayMechanicConversation([opening, "It stayed in third.", "At steady throttle."], {})!.guidance;
  assert.match(owner.detail, /felt the jolt at steady throttle/);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(task => task.id === "A2.A.22");
  assert.equal(task?.evidence?.id, "engine-torque-versus-shift-response");
  assert.deepEqual(task?.supportingEvidence?.map(e => e.id), ["shift-flare", "misfire-under-load"]);
});
