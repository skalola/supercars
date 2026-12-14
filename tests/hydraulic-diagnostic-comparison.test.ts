import assert from "node:assert/strict";
import { test } from "node:test";
import { hydraulicDiagnosticComparison } from "../modules/mechanic-intelligence/domain/hydraulic-diagnostic-comparison";

test("distinguishes pressure location and force from actual mechanical travel across systems", () => {
  for (const report of [
    "We measured differential pressure across the hydraulic lift cylinder ports. Does that prove the carriage moved?",
    "The shop measured a pressure drop across a hydraulic steering supply valve. Can this verify movement of the downstream rack?",
    "Pressure differed in both chambers of the hydraulic linkage actuator. Does that confirm the mechanism extended?",
  ]) {
    const finding = hydraulicDiagnosticComparison([report]);
    assert.ok(finding, report);
    assert.match(finding.detail, /effective area/);
    assert.match(finding.detail, /mechanical resistance/);
    assert.match(finding.nextChecks.join(" "), /same commanded event and load/);
    assert.ok(finding.sources.length >= 2);
    assert.ok(finding.sources.every(row => row.href.startsWith("https://www.energy.gov/")));
  }
});

test("separates matched pressure release with persistent drag from matched relief of drag", () => {
  const prefix = "After pedal release the left rear brake still dragged. ";
  const retained = hydraulicDiagnosticComparison([
    prefix + "At the same corner the caliper pressure dropped to zero while drag persisted. Does this isolate the cause?",
  ]);
  assert.match(retained?.title ?? "", /Mechanical resistance remains/);
  assert.match(retained?.detail ?? "", /specific cause/);
  const relieved = hydraulicDiagnosticComparison([
    prefix + "At the same corner the caliper pressure dropped to zero while the wheel immediately turned freely. Can this explain the drag?",
  ]);
  assert.match(relieved?.title ?? "", /hydraulic contribution/);
  assert.match(relieved?.detail ?? "", /source of the retained pressure/);
  assert.match(relieved?.nextChecks.join(" ") ?? "", /isolate stored energy/);
  const twoSided = hydraulicDiagnosticComparison([
    "The hydraulic actuator bound after the release command. In the same test pressure at its inlet dropped to zero while resistance persisted. What does that indicate?",
  ]);
  assert.match(twoSided?.title ?? "", /Separate retained pressure/);
});

test("withholds attribution for different corners, later change, or an unverified released pressure", () => {
  for (const report of [
    "The left rear brake still dragged after pedal release. At the right rear caliper pressure dropped to zero while it immediately turned freely. Does this prove the cause?",
    "The left rear brake still dragged after pedal release. The shop adjusted its linkage later. At the same corner caliper pressure dropped to zero while the wheel immediately turned freely. Can that isolate the cause?",
    "The hydraulic actuator retained pressure after the command was released. The same linkage still bound during the release test. Does this prove the mechanical part failed?",
  ]) {
    const finding = hydraulicDiagnosticComparison([report]);
    assert.match(finding?.title ?? "", /Separate retained pressure/, report);
    assert.match(finding?.detail ?? "", /present report does not identify a failed part/);
  }
});

test("declines unsupported observations, unrelated objectives, and immediate loss of braking", () => {
  for (const report of [
    "Reference: The hydraulic caliper pressure dropped to zero while its brake still dragged.\nDoes that prove a fault?",
    "Suppose the hydraulic caliper pressure stayed high after pedal release. Does that establish binding?",
    "The brake pedal went to the floor and the vehicle barely stops. Caliper pressure was checked. Does that show if I can drive home?",
    "The hydraulic piston has pressure upstream. How do I loosen the hose to relieve it?",
    "An electrical motor has voltage at the connector. Does this verify rotor motion?",
    "Pressure was measured upstream and downstream of a hydraulic actuator. What is the numerical pressure difference?",
  ]) assert.equal(hydraulicDiagnosticComparison([report]), undefined, report);
});


test("accepts diagnostic evidence requests without the literal pressure-drop or motion wording", () => {
  for (const [report, question] of [
    ["A fluid-powered ram stalls against a loaded carriage.", "What evidence should the shop collect to compare available pressure and opposing force?"],
    ["The cap end of a lift cylinder shows pressure and the supported load stays put.", "Which measurements would help the technician distinguish inadequate force from binding?"],
    ["The hydraulic lift will not extend under load.", "Where should the technician measure pressure to separate a circuit restriction from resistance at the ram?"],
  ]) {
    const finding = hydraulicDiagnosticComparison([report, question]);
    assert.ok(finding, question);
    assert.match(finding.detail, /pressure times effective area/);
    assert.match(finding.nextChecks.join(" "), /resisting load/);
  }
});

test("requests bracketing taps and preserves different component or event as a gap", () => {
  const miss = hydraulicDiagnosticComparison([
    "The gauge before the hydraulic valve was read during the first run. Motion was measured at actuator B during the second run. Which evidence should the shop collect to compare pressure and travel?",
  ]);
  assert.ok(miss);
  assert.match(miss.detail, /do not provide a matched/);
  assert.match(miss.nextChecks.join(" "), /immediately upstream and downstream.*same suspect component/);
  const mismatch = hydraulicDiagnosticComparison([
    "Pressure at hydraulic cylinder A was measured. Cylinder B did not move. What evidence would separate poor drive force from binding?",
  ]);
  assert.match(mismatch?.detail ?? "", /do not provide a matched/);
  const same = hydraulicDiagnosticComparison([
    "In the first run the hydraulic shop gauges bracketed the hose while the actuator remained still in that same run. Which measurements show whether pressure was lost across the hose or the mechanism bound?",
  ]);
  assert.ok(same);
  assert.doesNotMatch(same.detail, /do not provide a matched/);
  assert.match(same.nextChecks.join(" "), /same suspect component/);
});

test("an upstream deadhead reading cannot establish available force under a different loaded command", () => {
  const finding = hydraulicDiagnosticComparison([
    "A guarded hydraulic linkage stalled on its bench. The upstream gauge was read with the control valve deadheaded. No chamber pressure was taken during the command.",
    "Does the reading establish force at the ram? Which records can distinguish hydraulic supply from binding?",
  ]);
  assert.match(finding?.detail ?? "", /does not establish pressure at the actuator during the command/);
  assert.match(finding?.nextChecks.join(" ") ?? "", /local actuator-port pressure.*same loaded command/);
});

test("a capped-outlet bench recording cannot establish why the installed mechanism did not move", () => {
  const answer = hydraulicDiagnosticComparison([
    "A hydraulic actuator test reports inlet pressure with the outlet capped on a guarded test block. The installed actuator did not move. No actuator-port pressure was measured during a loaded command.",
    "Does that isolate binding in the installed actuator? Which record distinguishes insufficient hydraulic force from binding?",
  ]);
  assert.match(answer?.detail ?? "", /installed observation of no movement does not fill/);
  assert.match(answer?.nextChecks.join(" ") ?? "", /local actuator-port pressure.*opposing load/);
});

test("an earlier blanked-outlet reading cannot resolve a later nonmoving loaded actuator", () => {
  const result = hydraulicDiagnosticComparison([
    "An earlier report shows supply pressure with a plug sealing the hydraulic outlet. A later loaded inspection found no actuator movement, and no pressure readings at its ports during the command.",
    "Does that pressure prove binding, or what evidence would distinguish binding from insufficient delivered force?",
  ]);
  assert.match(result?.detail ?? "", /blocked circuit state.*does not establish pressure at the actuator during the commanded stroke under load/);
  assert.match(result?.nextChecks.join(" ") ?? "", /local actuator-port pressure.*same loaded command.*opposing load/);
});

test("a supply-line reading cannot replace missing local pressures during a documented loaded stroke", () => {
  const result = hydraulicDiagnosticComparison([
    "A shop recorded hydraulic supply line pressure. During the loaded stroke the actuator did not move, and no chamber pressure readings were taken.",
    "What evidence distinguishes a hydraulic delivery issue from binding?",
  ]);
  assert.match(result?.detail ?? "", /no pressure across the piston during that command/);
  assert.match(result?.nextChecks.join(" ") ?? "", /working- and opposing-port pressures.*same loaded command.*opposing load/);
});

test("a plugged supply port cannot substitute for a local pressure comparison during later motion failure", () => {
  const result = hydraulicDiagnosticComparison([
    "A hydraulic test record lists pressure with an outlet port sealed. Later the installed device did not move under the loaded command. No local pressure measurement was available.",
    "Does the earlier pressure prove mechanical binding?",
  ]);
  assert.match(result?.detail ?? "", /blocked circuit state.*does not establish pressure at the actuator/);
  assert.match(result?.nextChecks.join(" ") ?? "", /same loaded command.*opposing load/);
});

test("a denied blocked outlet is not admitted as a deadhead observation", () => {
  const result = hydraulicDiagnosticComparison([
    "Hydraulic supply pressure was recorded. The test team did not deadhead the valve. The actuator then did not move under load.",
    "Does that establish binding or inadequate delivered force?",
  ]);
  assert.doesNotMatch(result?.detail ?? "", /blocked circuit state/);
});
