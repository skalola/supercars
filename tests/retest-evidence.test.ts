import { strict as assert } from "node:assert";
import test from "node:test";
import { retestEvidence } from "../modules/mechanic-intelligence/domain/retest-evidence";
import { coupledChangeComparison } from "../modules/mechanic-intelligence/domain/comparison-evidence";
import { prepareSharedInquiry } from "../lib/mechanic-assistant/prepare-shared-inquiry";

test("an electrical difference across a load transition cannot localize a series loss", async () => {
  const report = "We measured voltage at the distribution block unloaded. Later the terminal voltage was recorded under load.";
  const question = "Can we subtract the readings to locate a voltage drop?";
  for (const role of ["CONSUMER","SERVICE_SHOP"] as const) {
    const trial = await prepareSharedInquiry([report, question], role);
    assert.match(trial.guidance.detail, /different|switching/);
    assert.match(trial.guidance.nextChecks?.join(" ") ?? "", /same reference/);
  }
  assert.equal(retestEvidence([report.replace("unloaded", "under load"), question]), undefined);
  assert.equal(retestEvidence([report, "Why does the controller click?"]), undefined);
});

test("change in the measured symptom is scoped to the repeated exposure", () => {
  for (const subject of ["slider","belt","pulley"]) {
    const before = "Before service the " + subject + " rattled on a dry surface in automatic mode for five minutes.";
    const after = "After service the same " + subject + " ran without rattle on a dry surface in automatic mode for the same duration.";
    const ask = "What does this comparison prove?";
    assert.match(retestEvidence([before,after,ask])?.detail ?? "", /five minutes.*does not prove/);
    assert.match(retestEvidence([before,after.replace("dry", "wet"),ask])?.detail ?? "", /cannot establish resolution/);
    assert.equal(retestEvidence([before,after.replace(subject, "alternate"),ask]), undefined);
    assert.equal(retestEvidence([before,after.replace("without rattle","without noise"),ask]), undefined);
  }
});

test("recurrence after restoration supersedes the apparent improvement in the alternate state", () => {
  for (const [original, alternate] of [["incline","level ground"],["manual mode","automatic mode"]]) {
    const first = "The indicator blinked on the " + original + " before service. It stayed off on " + alternate + " after service.";
    const again = "At the original " + original + " it blinked again. What does this support?";
    assert.match(retestEvidence([first,again])?.detail ?? "", /recurrence/);
    assert.equal(retestEvidence([first,again.replace("blinked","never blinked")]), undefined);
    assert.equal(retestEvidence([first,again.replace("blinked","rattled")]), undefined);
  }
});

test("missing original conditions are not inferred from the later test", () => {
  const answer = retestEvidence(["Before repair the log lists neither operating load nor commanded state. After repair the warning was absent at idle. Is this a comparable retest?"]);
  assert.match(answer?.detail ?? "", /commanded.*operating load/);
});

test("two simultaneous changes and a changed operating point prevent attribution", () => {
  const ask = "Does that establish which change fixed the problem?";
  const result = coupledChangeComparison(["The panel clicked on a static fixture at 8 °C. We adjusted a guide and installed a pad, it was quiet on the road at 20 °C.", ask]);
  assert.match(result?.detail ?? "", /8 °C to 20 °C/);
  assert.match(result?.detail ?? "", /different excitation/);
  const paired = coupledChangeComparison(["The rail rattled with the cover installed. For the repeat it was heated and the cover removed. It was silent.",ask]);
  assert.match(paired?.detail ?? "", /cannot isolate temperature/);
});

test("a controlled reversal binds the changed factor and observation across phases", () => {
  const report = "Speed was held fixed. A whistle was present at the inlet. They changed only the guide angle and the whistle disappeared. The original guide angle was restored and the whistle returned.";
  const ask = "What does this establish?";
  assert.match(retestEvidence([report, ask])?.detail ?? "", /guide angle/);
  assert.equal(retestEvidence([report.replace("original guide angle", "original fan speed"), ask]), undefined);
  assert.equal(retestEvidence([report.replace("whistle returned", "chatter returned"), ask]), undefined);
  assert.equal(retestEvidence([report.replace("held fixed", "varied"), ask]), undefined);
});

test("position-specific complaints require a comparable retest", () => {
  const report = "Before repair the slide rattled at full extension. After repair it made no rattle at mid-stroke.";
  assert.match(retestEvidence([report, "Does this prove a repair? What is missing?"])?.detail ?? "", /mid stroke.*full extension/);
  assert.equal(retestEvidence([report.replace("no rattle", "no buzz"), "Does this prove a repair?"]), undefined);
});

test("a torque rating in the evidence cannot authorize a torque specification", async () => {
  const report = "The drive was checked with its motor disconnected. Manual input took 3 N·m through most travel and 8 N·m at the same narrow point on repeated runs. The motor has a torque rating.";
  for (const role of ["CONSUMER", "SERVICE_SHOP"] as const) {
    const finding = await prepareSharedInquiry([report + " What does this establish about mechanical resistance?"], role);
    assert.equal(finding.guidance.diagnosticComparison, "MECHANICAL_RESISTANCE");
    const spec = await prepareSharedInquiry([report + " What tightening torque should the drive mount use?"], role);
    assert.equal(spec.guidance.diagnosticComparison, undefined);
  }
});

test("predictions, absent documentation and negated outcomes cannot verify a retest", () => {
  for (const report of [
    "Before service the load was unknown. After service the report was absent.",
    "Before service the motor rattled on a dry surface in automatic mode. After service the same motor rattle was not absent on a dry surface in automatic mode.",
    "Before service the motor rattled on a dry surface in automatic mode. After service the same motor should run without rattle on a dry surface in automatic mode.",
  ]) assert.equal(retestEvidence([report, "Does this establish that the original issue is resolved?"]), undefined);
});

test("position, duration and surface can be controlled independently of the fixture name", () => {
  const answer = retestEvidence([
    "The slide squeaked on a damp guide at high speed. After servicing it the shop recorded a quiet low-speed run on a dry guide. No record exists at the original setting.",
    "Does this prove the squeak is gone? List the comparison conditions.",
  ]);
  assert.match(answer?.detail ?? "", /dry, low speed.*damp, high speed/);
});

test("a shorthand factor must resolve to one physical control", () => {
  const report = "A rig made a buzzing sound. We changed only the guide wheel angle and the buzzing stopped. Returning the wheel to its original angle brought the buzzing back while all other settings stayed fixed.";
  assert.match(retestEvidence([report,"What can we infer?"])?.title ?? "", /controlled reversal/);
  assert.equal(retestEvidence([report.replace("Returning", "A second wheel was fitted. Returning"),"What can we infer?"]), undefined);
});
