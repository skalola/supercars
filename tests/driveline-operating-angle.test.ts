import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { aseTaskCoverage } from "../modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

const front = " What is the front U-joint operating angle?";
const rear = " What is the rear universal joint working angle?";
const plane = " Both shafts are in the same vertical plane.";

function ownerTurns(inquiry: string, observations: string[] = []) {
  return replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: inquiry, observations, evidence: [], fitment: [] }).map(turn => turn.replies[0]);
}

function both(inquiry: string, update?: string) {
  const owner = ownerTurns(inquiry, update ? [update] : []).at(-1)!;
  const api = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp: update });
  assert.equal(api.providerRequests, 0);
  if (api.result.answer) assert.equal(owner.title, api.result.answer);
  else assert.doesNotMatch(owner.title, /U-joint operating angle:/);
  return { owner, shop: api.result };
}

test("each joint uses its two adjoining members and a common direction", () => {
  const three = "The pinion shaft slopes 1.25° down toward the rear. The prop shaft slopes 2.75° up toward the rear. The gearbox output slopes 1° down toward the front. All three shafts lie in one vertical plane.";
  assert.equal(both(three + front).shop.answer, "Front U-joint operating angle: 1.75 degrees");
  assert.equal(both(three + rear).shop.answer, "Rear U-joint operating angle: 4 degrees");
  const reversedWords = "The pinion reads down 1.25° to the rear and the prop shaft reads up 2.75° to the rear.";
  assert.equal(both(reversedWords + plane + rear).shop.answer, "Rear U-joint operating angle: 4 degrees");
  const equal = "Readings were measured front to rear. The driveshaft reads 3 degrees down and the transmission output reads 3 degrees down.";
  assert.equal(both(equal + plane + front).shop.answer, "Front U-joint operating angle: 0 degrees");
  const level = "Propeller shaft is level and axle pinion shaft slopes 1 degree up toward the rear.";
  assert.equal(both(level + plane + rear).shop.answer, "Rear U-joint operating angle: 1 degree");
  assert.equal(aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(t => t.id === "A3.D.6")
    ?.supportingEvidence?.some(e => e.id === "coplanar-shaft-operating-angle"), true);
});

test("asks for the missing member, then completes its inclination from the answer", () => {
  const partial = "The driveshaft slopes 4.5 degrees down toward the rear." + plane;
  for (const [question, prompt, update, answer] of [
    [front, /transmission output shaft/, "1.5 degrees up.", "Front U-joint operating angle: 6 degrees"],
    [rear, /pinion shaft/, "The pinion shaft slopes 1.5 degrees down toward the rear.", "Rear U-joint operating angle: 3 degrees"],
  ] as const) {
    const result = both(partial + question);
    assert.match(result.owner.question ?? "", prompt);
    assert.match(result.shop.explanation, prompt);
    assert.equal(both(partial + question, update).shop.answer, answer);
  }
  assert.equal(both(partial + front, "The pinion shaft slopes 1.5 degrees down toward the rear.").shop.answer, null);
});

test("unsigned, unreferenced and out-of-plane readings cannot establish a true operating angle", () => {
  const report = "Seen from the side, the transmission output slopes 2 degrees down toward the rear and the driveshaft slopes 4 degrees down toward the rear.";
  const interim = both(report + front);
  assert.match(interim.owner.question ?? "", /same vertical plane/);
  assert.equal(both(report + front, "Yes.").shop.answer, "Front U-joint operating angle: 2 degrees");
  for (const changed of [
    report + " The driveshaft has a lateral offset.", report + " The axes lie in different vertical planes.",
    report.replace("slopes 2", "could slope 2") + plane, report.replace("4 degrees", "4 radians") + plane,
    report + " The driveshaft slopes 6 degrees down toward the rear." + plane,
    report + " The ride height changed between readings." + plane,
  ]) assert.equal(both(changed + front).shop.answer, null, changed);
  const unclear = report.replace("slopes 2 degrees down toward the rear", "reads 2 degrees") + plane + front;
  assert.match(both(unclear).owner.question ?? "", /rise or fall/);
  assert.equal(both(unclear, "It rises toward the rear.").shop.answer, "Front U-joint operating angle: 6 degrees");
  const signed = "Pinion reads -1.25 degrees and driveshaft reads +2 degrees." + plane + rear;
  assert.equal(both(signed).shop.answer, null);
  assert.equal(both(signed, "Up.").shop.answer, "Rear U-joint operating angle: 3.25 degrees");
  assert.equal(both(signed, "Positive means up toward the rear.").shop.answer, "Rear U-joint operating angle: 3.25 degrees");
});

test("follow-ups retain the shaft reading while keeping the plane requirement separate", () => {
  const partial = "The transmission output shaft slopes 1 degree down toward the rear." + front;
  const turns = ownerTurns(partial, ["4 degrees up.", "Yes."]);
  assert.match(turns[0].question ?? "", /driveshaft/);
  assert.match(turns[1].question ?? "", /same vertical plane/);
  assert.equal(turns[2].title, "Front U-joint operating angle: 5 degrees");
  const choices = partial + "\nA) 3 degrees\nB) Driveshaft slopes 4 degrees up toward the rear\nC) 5 degrees\nD) 4 degrees\nSelect one option.";
  const unanswered = both(choices);
  assert.equal(unanswered.shop.answer, null);
  assert.equal(unanswered.owner.examChoice, undefined);
});
