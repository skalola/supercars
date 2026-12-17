import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "../modules/benchmarking/domain/ase-foundation";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function check(inquiry: string, answer: string | null, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown",
    powertrain: "UNKNOWN", symptom: inquiry, observations: followUp ? [followUp] : [], evidence: [], fitment: [] }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  assert.equal(shop.result.answer, answer, inquiry);
  if (answer) {
    assert.equal(owner.title, answer);
    assert.ok(owner.sources.length);
  } else assert.doesNotMatch(owner.title, /^(?:Front|Rear|Both make the same number|Radial runout|Lateral runout)$/);
  return owner;
}

test("compares actual circumference across axle order, units and requested direction", () => {
  const inquiry = "My rear wheels cover 80 inches per turn and the front tires travel 2 m per turn. With no slip over the same distance, which axle makes more turns?";
  check(inquiry, "Front");
  check(inquiry.replace("more", "fewer"), "Rear");
  check("With no slip over the same distance, the fronts roll 1.95 m per turn and the rears roll 201 cm. Which axle will turn more times?", "Front");
  check(inquiry.replace("2 m", "2032 mm"), "Both make the same number");
  for (const invalid of [inquiry.replace("2 m", "0 m"), inquiry.replace("front tires", "rear tires"),
    inquiry.replace("80 inches per turn", "80 inches per minute"), inquiry.replace("which axle makes more turns?", "can I use these tires?")]) check(invalid, null);
});

test("retains known travel conditions and withholds a ranking for unequal travel or slipping", () => {
  const inquiry = "Front rolling circumference is 201 cm and rear rolling circumference is 200 cm. Over equal distances, which axle turns more?";
  assert.match(check(inquiry, null).question ?? "", /without slipping/);
  check(inquiry, "Rear", "Without slipping.");
  check(inquiry.replace("Over equal distances, ", ""), "Rear", "Both axles covered the same distance without slipping.");
  check(inquiry.replace("Over equal distances", "Over different distances"), null);
  const slip = inquiry.replace("Over equal distances", "With wheelspin");
  check(slip, null);
  check(slip, "Front", "During that same interval, the rear wheels made 9 turns and the fronts made 11 turns.");
  check(slip, null, "Yesterday, the rear wheels made 9 turns and the fronts made 11 turns.");
});

test("classifies rim displacement from measurement direction on a rotating wheel", () => {
  const inquiry = "During wheel rotation, the dial gauge tracks the rim face moving parallel to the spindle axis. Is this radial or lateral runout?";
  check(inquiry, "Lateral runout");
  check(inquiry.replace("parallel to the spindle axis", "toward and away from the hub center"), "Radial runout");
  for (const invalid of [inquiry.replace("the rim face", "the brake disc"), inquiry.replace("During wheel rotation, ", ""),
    inquiry.replace("Is this radial or lateral runout?", "Should I replace the rim?")]) check(invalid, null);
});

test("asks for the reference direction and completes only the observed rim measurement", () => {
  const inquiry = "As the wheel turns, the indicator shows the rim lip moving back and forth. What kind of runout is this?";
  assert.match(check(inquiry, null).question ?? "", /axle centerline/);
  check(inquiry, "Lateral runout", "Side to side along the axle.");
  check(inquiry, "Radial runout", "It moved toward and away from the axle centerline.");
  check(inquiry, null, "I only saw the steering wheel shake.");
});

test("maps wheel geometry references to the corresponding ASE task candidates", () => {
  const tasks = aseTaskCoverage().topics.flatMap(topic => topic.tasks);
  assert.equal(tasks.find(task => task.id === "A4.D.6")?.evidence?.id, "rim-runout-indicator-direction");
  assert.ok(tasks.find(task => task.id === "A3.F.12")?.supportingEvidence?.some(item => item.id === "rolling-distance-and-wheel-revolutions"));
});

test("uses an explicit rim rotation from the previous sentence for the indicator observation", () => {
  const inquiry = "We rotated the wheel on the balancer. The indicator tracks the rim edge moving toward and away from the hub center. What kind of runout is this?";
  check(inquiry, "Radial runout");
  check(inquiry.replace("toward and away from the hub center", "side to side along the spindle axis"), "Lateral runout");
  const ambiguous = inquiry.replace("toward and away from the hub center", "back and forth");
  assert.match(check(ambiguous, null).question ?? "", /indicator|axle/);
  check(ambiguous, "Radial runout", "It moved toward and away from the wheel axis.");
  check(inquiry.replace("rotated the wheel", "mounted the wheel"), null);
  check(inquiry.replace("rotated the wheel", "rotated the brake rotor"), null);
  check(inquiry.replace("The indicator tracks the rim edge moving toward and away from the hub center", "The balance display reads 15 grams"), null);
});
