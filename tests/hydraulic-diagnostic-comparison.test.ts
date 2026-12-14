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
    assert.equal(finding.sources.length, 2);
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
