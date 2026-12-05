import assert from "node:assert/strict";
import test from "node:test";
import { measurementEvidenceGuidance } from "../modules/mechanic-intelligence/domain/measurement-evidence-guidance";

const witness = "During the same sweep the shutter was commanded closed, but an independent camera confirmed the shutter stayed open.";
const ask = " What does this show about movement?";
const answer = (message: string) => measurementEvidenceGuidance([message]);
test("compares actual endpoints in either direction, distinguishing rest from motion", () => {
  assert.match(answer(witness + ask)!.detail, /requested closed.*stayed open/);
  assert.match(answer(witness.replace("stayed open", "stayed shut") + ask)!.detail, /Remaining there does not demonstrate movement/);
  assert.match(answer(witness.replace("stayed open", "reached the closed stop") + ask)!.title, /Movement was observed/);
  for (const report of [
    witness.replace("shutter stayed", "valve stayed"),
    witness.replace("same sweep", "other sweep"),
    witness.replace("confirmed", "might have confirmed"),
    witness.replace("independent camera", "tablet display"),
    witness.replace("During", "If during"),
    witness.replace("stayed open", "initially stayed open"),
    witness.replace("but an", "but on another run an"),
    witness.replace("but an", "but the shutter was requested open and an"),
    witness.replace("During the same sweep", "During the same sweep the engine ran. Separately"),
  ]) assert.equal(answer(report + ask), undefined, report);
});
test("requires the same speed target and recovery under the applied load", () => {
  const report = "Automatic mode was active. The target held at 820 rpm. When the load increased the regulator increased its output and the measured engine speed returned to 820 rpm.";
  const question = " What does this tell us about the loop?";
  assert.match(answer(report + question)!.detail, /returned to the unchanged 820 rpm/);
  for (const variant of [report.replace("820 rpm.", "900 rpm."), report.replace("820 rpm.", "820.5 rpm."),
    report.replace("returned to 820 rpm", "returned to 820 km/h"), report.replace("Automatic", "Manual"),
    report.replace("load increased", "load came off"), report.replace("load increased", "load increased but the setpoint changed"),
    report.replace("measured engine speed", "desired engine speed")]) {
    assert.equal(answer(variant + question), undefined, variant);
  }
});
test("keeps a second test distinct from a synchronized channel comparison", () => {
  const inquiry = "The scan position tracks its target. On a second run an independent camera showed the shutter stopping mid-travel. Which observation should I reconcile?";
  assert.match(answer(inquiry)!.detail, /shutter stopping mid-travel/);
  assert.doesNotMatch(answer(inquiry.replace("camera showed", "camera might have showed"))!.detail, /shutter stopping/);
  const observed = "The rear height returned to target after ballast was added in automatic mode.";
  const timing = " The request log and height recorder used separate clocks with unknown offset. Can I quote the delay in milliseconds?";
  assert.match(answer(observed + timing)!.detail, /return to target after load was added/);
  assert.doesNotMatch(answer(observed + timing.replace("unknown offset", "verified alignment"))!.detail, /no established alignment/);
});

test("uses a reported sensor comparison only for an identified physical observation", () => {
  const report = "The position sensor reports full cold. At the same instant a technician directly observed the door still at the warm stop, contradicting the sensor.";
  const question = " Which evidence should we reconcile?";
  assert.match(answer(report + question)!.detail, /physical observation and sensor disagree/);
  for (const variant of [report.replace("same instant", "previous test"), report.replace("observed the door", "observed the scanner display"),
    report.replace("directly observed", "might have directly observed")]) {
    assert.doesNotMatch(answer(variant + question)?.detail ?? "", /physical observation and sensor disagree/);
  }
  assert.doesNotMatch(answer("The controller never requested warm. Does this prove the blend door moved?")?.detail ?? "", /establishes the request/);
});
