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

test("uses live peers on the same bus to prioritize the missing controller branch", () => {
  const first = "The scan tool can't reach the TCM. What should I check?";
  assert.match(evaluate(first).owner.question ?? "", /other modules/);
  assert.match(evaluate(first, "On the same scan, all other modules on the same bus responded.").answer ?? "", /TCM and its network branch/);
  assert.match(evaluate("My scanner can't talk to the gearbox computer, but the rest of the modules on that bus are online. What do I check next?").explanation, /loaded power and ground/);
  for (const other of ["Yesterday all other modules on the same bus responded.", "On my other car, all other modules on the same bus responded.", "On the same scan the radio responds on a different bus."]) {
    assert.equal(evaluate(first, other).answer, null);
  }
});

test("uses topology to distinguish shared segment checks from cross-network access", () => {
  const pair = "On the full scan the ECM, ABS and TCM are not responding. Where do we start?";
  assert.match(evaluate(pair).owner.question ?? "", /diagram/);
  assert.match(evaluate(pair, "The diagram shows these modules on the same segment.").answer ?? "", /missing modules share/);
  assert.match(evaluate(pair, "The diagram puts them on different buses.").answer ?? "", /both networks/);
  assert.equal(evaluate(pair, "The diagram puts them on different buses. The diagram puts both on the same bus.").answer, null);
  assert.equal(evaluate("TCM and ABS are offline. Are the brakes safe?").answer, null);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(item => item.id === "A2.A.20");
  assert.equal(task?.evidence?.id, "controller-reachability-and-shared-network-paths");
});

test("keeps stored code reporters distinct from missing modules", () => {
  const stored = "The ECM and ABS stored U0101.";
  assert.equal(evaluate(stored).answer, null);
  const restored = evaluate(stored + " All modules respond now. Is the TCM bad?");
  assert.match(restored.answer ?? "", /Communication is back/);
  assert.match(restored.explanation, /during the symptom/);
  const contradictory = evaluate("The TCM is offline. All modules respond now. Is the TCM bad?");
  assert.equal(contradictory.answer, null);
  assert.match(contradictory.owner.title, /timing/);
});
