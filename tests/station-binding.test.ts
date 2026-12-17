import assert from "node:assert/strict";
import test from "node:test";
import { projectStations } from "../modules/mechanic-intelligence/domain/station-binding";
import { bindPhysicalMeasurements } from "../modules/mechanic-intelligence/domain/physical-measurement-binding";

test("station aliases map from placement, independently of narration, names, and unit order", () => {
  const input = ["Port Q2 is immediately downstream of the screen. Port M-7 sits directly upstream of the screen.",
    "Q2: 160 Pa. 0.38 kPa at M-7. Both used the same reference."];
  for (const parts of [input, [...input].reverse()]) {
    const projected = projectStations(parts.join(" "));
    assert.equal(projected?.adjacent, true);
    assert.match(projected!.report, /downstream tap: 160 Pa/);
    assert.match(projected!.report, /0.38 kPa at upstream tap/);
  }
});

test("direct inlet and outlet placements identify the same span", () => {
  const result = projectStations("The stations are at the inlet of the adapter and at the outlet of the adapter. Outlet: 21 kPa. Inlet: 28 kPa.");
  assert.equal(result?.adjacent, true);
  assert.match(result!.report, /downstream tap: 21 kPa.*upstream tap: 28 kPa/);
});

test("placement order is explicit in respectively pairs and inverted locative statements", () => {
  const respective = projectStations("Station 1 and station 2 are directly downstream and upstream of the insert, respectively. 1: 16 Pa. 2: 25 Pa.");
  assert.match(respective?.report ?? "", /downstream tap: 16 Pa.*upstream tap: 25 Pa/);
  const inverse = projectStations("Immediately upstream of the insert is port R. Right after the insert is point S. 23 Pa at R. Port S indicated 17 Pa.");
  assert.match(inverse?.report ?? "", /23 Pa at upstream tap.*downstream tap read 17 Pa/);
});

test("pressure qualifiers and missing measurements survive the projection", () => {
  const result = projectStations("Point L1 is just before a core. Point L2 is just after the core. L1: 37 kPa gauge. L2 rating: 20 kPa. No actual pressure at L2 was recorded.");
  assert.equal(result?.adjacent, true);
  const [upstream] = bindPhysicalMeasurements([result!.report.split(". ")[2]], "upstream tap", "pressure");
  assert.equal(upstream?.reference, "gauge");
  assert.equal(upstream?.kind, "OBSERVED");
  assert.match(result!.report, /downstream tap rating: 20 kPa/);
  assert.match(result!.report, /No actual pressure at downstream tap was recorded/);
});

test("physical topology can be projected before measurements, while remote placement remains remote", () => {
  assert.equal(projectStations("Station A is immediately before the housing. Station B is immediately after the housing.")?.adjacent, true);
  assert.equal(projectStations("Station A lies upstream of the housing. Station B lies downstream of the housing.")?.adjacent, false);
});

test("missing, conflicting, negated, and cross-component placements are withheld", () => {
  for (const report of [
    "A logged 200 Pa. B logged 27 Pa.",
    "A is upstream of the panel and downstream of the panel. B is directly downstream of the panel.",
    "Port A is not immediately upstream of the screen. Port B is immediately after the screen.",
    "Port A is upstream of the screen. Port B is downstream of the baffle.",
    "Station A and station B are just upstream and downstream of the core. A recorded 50 Pa and B recorded 30 Pa.",
    "Port A is just before the screen. Port B is just after the screen. It was tested in reversed flow.",
  ]) assert.equal(projectStations(report), undefined, report);
});

test("a bracket declaration requires independent orientation evidence for both named stations", () => {
  const setup = "Taps A and B directly bracket the core. A is downstream. B is upstream.";
  const projected = projectStations(setup + " At B 410 Pa was recorded. A: 230 Pa.");
  assert.equal(projected?.adjacent, true);
  assert.match(projected!.report, /At upstream tap 410 Pa.*downstream tap: 230 Pa/i);
  assert.equal(projectStations("Taps A and B directly bracket the core. A: 410 Pa. B: 230 Pa."), undefined);
});

test("face identity and coordinated references keep one physical segment", () => {
  const first = "Station east is on the inlet face of the diffuser and station west is on the outlet face of the diffuser.";
  assert.equal(projectStations(first)?.adjacent,true);
  const joint = "Tap A lies just before the mesh and tap B just after it.";
  assert.equal(projectStations(joint)?.adjacent,true);
  assert.equal(projectStations(joint.replace(" and ", ". ")),undefined);
  assert.equal(projectStations(first.replace("outlet face of the diffuser","outlet face of the plenum")),undefined);
});

test("field annotations cannot invert the sides of a named interface", () => {
  const report = "Tap W9, dated today, is on the upstream face of the cartridge. Sensor C8, checked twice, is at the downstream face of the cartridge.";
  assert.equal(projectStations(report)?.adjacent,true);
  assert.equal(projectStations(report.replace("upstream","downstream")),undefined);
  assert.equal(projectStations(report.replace("the cartridge","the housing")),undefined);
});
