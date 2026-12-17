import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "@/modules/mechanic-intelligence/application/review-engineering-inquiry";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const dripping = "ATF is dripping off the transmission pan.";
const trace = "After cleaning and drying the case, fresh ATF first appeared at the cooler line fitting.";
const originQuestion = " Where is the leak?";
const both = " Where is the leak and what does the sample indicate?";

function evaluate(inquiry: string, followUp?: string) {
  const owner = replayMechanicConversation(followUp ? [inquiry, followUp] : [inquiry], {})!.guidance;
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(shop.result.answer, owner.title);
  return { owner, ...shop.result };
}

test("localizes only an identified fresh trace and preserves a three-turn investigation", () => {
  assert.match(evaluate("There's a pink spot on my driveway under the gearbox. Is it transmission fluid?").owner.title, /Identify/);
  for (const observation of [dripping, "My tranny pan is wet.", "The cooler line fitting is oily."]) {
    assert.equal(evaluate(observation + " Is the pan gasket leaking?").answer, null);
  }
  const loc = evaluate(dripping + originQuestion, trace);
  assert.match(loc.answer ?? "", /cooler line fitting/);
  assert.match(loc.explanation, /interface/);
  const conversation = replayMechanicConversation(["There is a red puddle under my transmission." + originQuestion,
    "The shop confirmed it is ATF.", "The case was cleaned and dried. The first fresh fluid was at the axle seal."], {})!;
  assert.match(conversation.guidance.title, /traced to the axle seal/);
  assert.equal(evaluate(trace + " " + trace.replace("cooler line fitting", "drain plug") + originQuestion).answer, null);
});

test("keeps leak source, sample provenance and fluid condition independent", () => {
  assert.equal(evaluate("A puddle under the transmission is milky. Is the fluid contaminated?").answer, null);
  assert.equal(evaluate("The ATF sample is dark brown. Is my ATF bad?").answer, null);
  const combined = evaluate(trace + " The ATF sample is milky and smells burnt." + both);
  assert.match(combined.explanation, /cooler line fitting/);
  assert.match(combined.explanation, /testing for water or coolant/);
  assert.match(combined.explanation, /heat-related/);
  assert.equal(combined.owner.sources.length, 2);
  const partial = evaluate(dripping + " The ATF sample contains metal fragments." + both);
  assert.equal(partial.answer, null);
  assert.match(partial.explanation, /internal wear/);
  assert.match(partial.owner.question ?? "", /fresh ATF/);
});

test("handles negation and conflicting findings without diagnosing a specific failed component", () => {
  const color = "The ATF sample is brown. What does the sample show?";
  assert.match(evaluate(color, "That same sample is cloudy and has no burnt odor.").explanation, /testing for water/);
  assert.equal(evaluate(color, "In another car the ATF sample contains metal chunks.").answer, null);
  const dark = evaluate("The ATF sample is brown and does not smell burnt. Is my ATF bad?");
  assert.match(dark.owner.question ?? "", /transparent or cloudy/);
  assert.doesNotMatch(dark.owner.question ?? "", /odor|smell/);
  assert.match(evaluate("The ATF sample has fine silver streaks. What does the sample show?").explanation, /particle size/);
  const contradictory = evaluate("The ATF sample smells burnt and has no burnt odor. What does the sample show?");
  assert.equal(contradictory.answer, null);
  assert.match(contradictory.explanation, /conflict/);
  assert.match(evaluate("The ATF sample is transparent and has no burnt smell and has no visible debris. Is my ATF bad?").answer ?? "", /No visible debris/);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(item => item.id === "A2.A.10");
  assert.equal(task?.evidence?.id, "transmission-external-fluid-leak-origin");
  assert.ok(task?.supportingEvidence?.some(item => item.id === "transmission-fluid-sample-condition"));
});
