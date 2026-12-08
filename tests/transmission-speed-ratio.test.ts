import assert from "node:assert/strict";
import test from "node:test";
import { replayConsumerDiagnosticCase } from "../modules/benchmarking/domain/mechanic-consumer-baseline";
import { aseTaskCoverage } from "../modules/benchmarking/domain/ase-foundation";
import { reviewEngineeringInquiry } from "../modules/mechanic-intelligence/application/review-engineering-inquiry";

function both(inquiry: string, followUp?: string) {
  const owner = replayConsumerDiagnosticCase({
    make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN", symptom: inquiry,
    observations: followUp ? [followUp] : [], evidence: [], fitment: [],
  }).at(-1)!.replies[0];
  const shop = reviewEngineeringInquiry({ mode: "ENGINEERING_INQUIRY", inquiry, followUp });
  assert.equal(shop.providerRequests, 0);
  if (shop.result.answer) assert.equal(owner.title, shop.result.answer);
  else assert.doesNotMatch(owner.title, /Observed (?:transmission )?ratio/i);
  return { owner, shop: shop.result };
}

const settled = "Holding a steady gear, same snapshot: output shaft speed 1,600 rpm and transmission input speed 1,200 rpm.";
const range = " The commanded gear ratio range is 0.75 to 0.82.";
const compare = " Is the measured ratio in range?";

test("uses the measured shaft roles, settled frame and supplied inclusive range", () => {
  const pass = both(settled + range + compare);
  assert.equal(pass.shop.answer, "Observed ratio is within the supplied range");
  assert.match(pass.owner.detail, /0.75:1/);
  assert.match(pass.owner.sources[0].href, /10042386/);
  assert.equal(both(settled.replace("1,200", "1,600") + range + compare).shop.answer, "Observed ratio is outside the supplied range");
  assert.equal(both(settled + compare).shop.answer, null);
  assert.equal(both(settled + compare, "For that commanded gear the ratio range is 0.7 to 0.9.").shop.answer, pass.shop.answer);
  assert.equal(both(settled + compare, "For another commanded gear the ratio range is 0.7 to 0.9.").shop.answer, null);
});

test("requires corresponding channels and completes a missing speed from the same frame", () => {
  const inquiry = "Same sample: engine speed 2300 rpm, OSS 1000 rpm. What is the gear ratio?";
  assert.match(both(inquiry).shop.explanation, /input \(turbine\) shaft speed/);
  assert.equal(both(inquiry, "In that same scan frame, turbine speed was 1750 rpm.").shop.answer, "Observed transmission ratio: 1.75:1");
  assert.equal(both(inquiry, "Yesterday, turbine speed was 1750 rpm.").shop.answer, null);
  const unpaired = "Input shaft speed 1600 rpm and OSS 800 rpm. What is the transmission ratio?";
  assert.match(both(unpaired).owner.question ?? "", /same scan frame/);
  assert.equal(both(unpaired, "Both readings were taken together.").shop.answer, "Observed transmission ratio: 2:1");
  assert.equal(both("Different snapshots: " + unpaired, "Both readings were taken together.").shop.answer, null);
});

test("does not reuse transition readings after the shift settles", () => {
  const shifting = "During a shift, same snapshot: ISS 2100 rpm and OSS 900 rpm." + range + compare;
  assert.match(both(shifting).shop.explanation, /shift transition/i);
  assert.equal(both(shifting, "The shift has finished.").shop.answer, null);
  const fresh = "For the same commanded gear, a new snapshot after the shift settled: ISS 1200 rpm and OSS 1600 rpm.";
  assert.equal(both(shifting, fresh).shop.answer, "Observed ratio is within the supplied range");
  assert.equal(both(shifting, fresh.replace(" and OSS 1600 rpm", "")).shop.answer, null);
});

test("withholds a verdict with invalid or conflicting signals or limits", () => {
  for (const report of [
    settled.replace("1,600", "0"), settled.replace("1,200", "-90"),
    settled.replace("1,600 rpm", "40 mph"), settled.replace("output shaft speed", "wheel speed"),
    settled.replace(" and transmission", ", OSS 900 rpm and transmission"),
    settled.replace("same snapshot", "same snapshot from yesterday and a different run"),
  ]) assert.equal(both(report + range + compare).shop.answer, null);
  assert.equal(both(settled + range.replace("0.82", "0.70") + compare).shop.answer, null);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(item => item.id === "A2.A.16");
  assert.equal(task?.evidence?.id, "transmission-input-output-speed-ratio");
  assert.ok(task?.supportingEvidence?.some(item => item.id === "ideal-gear-speed-ratio"));
});

test("both agents separate engine, turbine and output channels in workshop scan lists", () => {
  const context = "An automatic is holding a gear with its converter unlocked.";
  const ask = " What is the actual transmission input-to-output speed ratio?";
  for (const report of [
    "Simultaneous scan readings were engine 2,800 rpm, turbine 1,350 rpm, and output 1,800 rpm.",
    "The same snapshot shows 1,800 rev/min at OSS and 1,350 rev/min at TSS.",
    "My scanner recorded these speeds together: OSS 1,800 rpm, engine 2,800 rpm, and ISS 1,350 rpm.",
    "The same scan frame showed transmission output speed 1,800 rpm and ISS 1350 rpm.",
  ]) {
    const answer = both(context + " " + report + ask);
    assert.equal(answer.shop.answer, "Observed transmission ratio: 0.75:1");
    assert.match(answer.owner.detail, /1350 rpm divided by output 1800 rpm/);
  }
});

test("one reply supplies only the missing shaft speed from the requested frame", () => {
  const ask = " What is the actual gear ratio?";
  const inputMissing = "An automatic is holding a gear with its torque converter unlocked. Engine speed is 2400 rpm and transmission output is 1000 rpm." + ask;
  const outputMissing = "Holding a gear. Simultaneous scan speeds are engine 2600 rpm and turbine 2400 rpm." + ask;
  assert.match(both(inputMissing).owner.question ?? "", /input \(turbine\) shaft speed/);
  assert.match(both(outputMissing).owner.question ?? "", /output shaft speed/);
  assert.equal(both(inputMissing, "1,800 rpm.").shop.answer, "Observed transmission ratio: 1.8:1");
  assert.equal(both(outputMissing, "In the same sample, 1,600 rpm at the output shaft.").shop.answer, "Observed transmission ratio: 1.5:1");
  for (const wrong of ["Engine 1800 rpm.", "Output 1800 rpm.", "Yesterday ISS was 1800 rpm.", "1800 mph.", "If the turbine was at 1800 rpm."]) {
    assert.equal(both(inputMissing, wrong).shop.answer, null, wrong);
  }
  assert.equal(both(inputMissing.replace("unlocked", "locked")).shop.answer, null);
});

test("a scan list cannot borrow another frame's shaft, a wheel reading or an answer choice", () => {
  const ask = " What is the actual speed ratio?";
  for (const report of [
    "Input 2000 rpm. Simultaneous scan readings are engine 2100 rpm and output 1000 rpm.",
    "Simultaneous scan readings are engine 2100 rpm and output 1000 rpm. Input 2000 rpm.",
    "Simultaneous scan readings are input 2000 rpm. Simultaneous scan readings are output 1000 rpm.",
    "Simultaneous scan readings are turbine 2200 rpm, ISS 2100 rpm and output 1000 rpm.",
    "Simultaneous scan readings are turbine 2200 rpm and wheel speed 1000 rpm.",
    "Simultaneous scan readings are turbine 2200 rpm and output 0 rpm.",
    "Simultaneous scan readings are turbine 2200 rpm and commanded output 1000 rpm.",
  ]) assert.equal(both(report + ask).shop.answer, null, report);
  const missing = both("Engine speed 2000 rpm and OSS 1000 rpm." + ask +
    "\nA) 2:1\nB) Turbine 1700 rpm\nC) 1.70:1\nD) 1:1\nSelect one option.");
  assert.equal(missing.shop.answer, null);
  assert.equal(missing.owner.examChoice, undefined);
});

test("engine-only evidence needs both channels and later turns retain the gear specification separately", () => {
  const engineOnly = "The transmission is holding a gear. Engine speed was 2300 rpm. What is the observed transmission ratio?";
  assert.match(both(engineOnly).owner.question ?? "", /input \(turbine\) and output shaft speeds/);
  assert.equal(both(engineOnly, "1900 rpm.").shop.answer, null);
  assert.equal(both(engineOnly, "From the same snapshot, OSS 1200 rpm and TSS 1800 rpm.").shop.answer, "Observed transmission ratio: 1.5:1");
  const turns = replayConsumerDiagnosticCase({ make: "unknown", generation: "unknown", system: "unknown", powertrain: "UNKNOWN",
    symptom: "Holding a gear. Engine speed 2300 rpm and OSS 1000 rpm. Is the measured ratio in range?",
    observations: ["1800 rpm.", "For that commanded gear the ratio range is 1.75 to 1.85."], evidence: [], fitment: [] });
  assert.match(turns[1].replies[0].question ?? "", /ratio range/);
  assert.equal(turns[2].replies[0].title, "Observed ratio is within the supplied range");
});
