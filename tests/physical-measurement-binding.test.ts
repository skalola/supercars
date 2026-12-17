import assert from "node:assert/strict";
import test from "node:test";
import { bindPhysicalMeasurements } from "../modules/mechanic-intelligence/domain/physical-measurement-binding";
import { pressureBalance } from "../modules/mechanic-intelligence/domain/pressure-balance";
import { spatialPressure } from "../modules/mechanic-intelligence/domain/spatial-pressure";

test("quantity, unit, reference and endpoint survive equivalent syntax and independent ordering", () => {
  for (const reading of [
    "The upstream pressure was 260 kPa gauge.",
    "260000 Pa gauge at the upstream pressure.",
    "Upstream pressure (gauge): 2.6 bar.",
    "2600 hectopascals gauge for the upstream pressure.",
  ]) {
    const [bound] = bindPhysicalMeasurements([reading], "upstream pressure", "pressure");
    assert.equal(bound?.kind, "OBSERVED");
    assert.equal(bound?.reference, "gauge");
    assert.ok([260, 260000, 2.6].includes(bound.value));
  }
});

test("observations are distinguished from a rating and a hypothetical value within an evidence turn", () => {
  const records = bindPhysicalMeasurements([
    "The opposing force is rated at 150 newtons; the opposing force was measured at 190 N.",
    "The opposing force would be 210 N.",
    "The opposing force was not measured.",
  ], "opposing force", "force");
  assert.deepEqual(records.map(reading => [reading.value, reading.kind]), [[150, "RATING"], [190, "OBSERVED"], [210, "UNCONFIRMED"]]);
  assert.equal(bindPhysicalMeasurements(["Opposing force: 0.19 kN·m."], "opposing force", "force").length, 0);
  assert.equal(bindPhysicalMeasurements(["Upstream pressure gauge: 100 kPa absolute."], "upstream pressure", "pressure")[0]?.kind, "UNCONFIRMED");
});

test("physical force reuses equivalent value-first input while refusing a rating-only load", () => {
  const question = "What force margin does the piston have against its load?";
  const event = "The piston figures below were recorded simultaneously.";
  const margin = pressureBalance([
    event, "150 newtons of opposing load. 3 square centimeters of effective area. 600 kPa of differential pressure.", question,
  ]);
  assert.match(margin?.detail ?? "", /180 N.*30 N surplus/);
  const rated = pressureBalance([
    event, "Opposing load rated at 150 N. Effective area: 3 cm². Differential pressure: 600 kPa.", question,
  ]);
  assert.match(rated?.nextChecks.join(" ") ?? "", /opposing load/);
  assert.doesNotMatch(rated?.detail ?? "", /30 N surplus/);
});

test("direct and value-first tap forms can be mixed while maintaining directional sign", () => {
  const setup = "Common-reference static taps directly bracketed a mesh plate and were read simultaneously in the same test.";
  const ask = "What pressure drop did they measure?";
  for (const values of [
    "Downstream pressure: 430 Pa. 650 pascals at the upstream tap.",
    "650 pascals at the upstream tap. Downstream pressure: 430 Pa.",
  ]) assert.match(spatialPressure([setup, values, ask])?.detail ?? "", /220 Pa/);
});

test("ratings and unresolved duplicate tap readings do not produce a verified differential", () => {
  const setup = "Common-reference static taps directly bracketed a mesh plate and were read simultaneously.";
  const ask = "What pressure drop did they measure?";
  for (const readings of [
    "The upstream pressure was rated at 600 Pa. Downstream pressure: 430 Pa.",
    "Upstream pressure: 600 Pa. 650 pascals at the upstream tap. Downstream pressure: 430 Pa.",
  ]) {
    const result = spatialPressure([setup, readings, ask]);
    assert.match(result?.detail ?? "", /unambiguous observed reading/);
    assert.doesNotMatch(result?.detail ?? "", /170 Pa|220 Pa/);
  }
});

test("separate events prevent arithmetic even with otherwise complete force operands", () => {
  const result = pressureBalance([
    "Effective area: 3 cm². Differential pressure: 600 kPa while applying. Opposing load: 110 N.",
    "The pressure and load were recorded in different strokes.",
    "What force margin does the piston have against its load?",
  ]);
  assert.match(result?.nextChecks.join(" ") ?? "", /same commanded event/);
  assert.doesNotMatch(result?.detail ?? "", /70 N/);
});

test("categorical endpoint states rule out a comparison even when readings were omitted", () => {
  const evaluate = (evidence: string[]) => spatialPressure(evidence.concat("Does this establish the pressure drop across the test section?"));
  const upstream = "The upstream static tap was checked while the blower was stopped.";
  const downstream = "The downstream static tap was checked with the blower running.";
  for (const order of [[upstream, downstream], [downstream, upstream]]) {
    const result = evaluate(order);
    assert.match(result?.detail ?? "", /different flow or load states/);
    assert.match(result?.nextChecks.join(" ") ?? "", /same flow and load with a common gauge reference/);
  }
});

test("identified matched taps still require actual values, without repeating known setup prerequisites", () => {
  const setup = "Upstream and downstream static taps directly bracketed a mesh panel.";
  const question = "What pressure drop does this establish?";
  const completeSetup = spatialPressure([
    setup, "Both gauges were zeroed to room air, and the endpoints were recorded together.", question,
  ]);
  assert.match(completeSetup?.detail ?? "", /actual signed pressures.*needed/);
  assert.equal(completeSetup?.nextChecks.length, 1);
  const incomplete = spatialPressure([setup, question]);
  assert.match(incomplete?.nextChecks.join(" ") ?? "", /same operating event.*common gauge reference/);
});

test("bracketed component labels preserve the result when endpoint clauses are swapped", () => {
  const setup = "Synchronized pressure taps were directly before and after the baffle. They share the same reference.";
  const before = "The tap before the baffle read 82 kPa.";
  const after = "The tap after the baffle read 73 kPa.";
  for (const observations of [[before, after], [after, before]]) {
    assert.match(spatialPressure([setup, ...observations, "What pressure difference did the taps measure?"])?.detail ?? "", /9 kPa/);
  }
});

test("qualified tap labels in separate records bind to same-test setup in either order", () => {
  const low = "The downstream bench strainer tap was at 450 Pa.";
  const high = "The upstream strainer tap was at 670 Pa.";
  const setup = "The pressure taps directly bracket the test strainer and were measured together under steady flow using a shared reference.";
  for (const reports of [[low, high, setup], [setup, high, low]]) {
    const result = spatialPressure([...reports, "What pressure drop is supported by this test?"]);
    assert.match(result?.detail ?? "", /220 Pa/);
  }
  assert.doesNotMatch(spatialPressure([
    low, high, setup.replace("measured together", "measured in different runs"),
    "What pressure drop is supported by this test?",
  ])?.detail ?? "", /220 Pa/);
});

test("one numerical occurrence cannot populate both directional roles", () => {
  const setup = "The static taps directly bracketed the screen. Both were read at the same instant with a common reference.";
  const question = "What pressure drop is established?";
  const reused = spatialPressure([setup, "Upstream tap: 400 Pa at the downstream tap.", question]);
  assert.match(reused?.detail ?? "", /one unambiguous observed reading/);
  assert.doesNotMatch(reused?.detail ?? "", /readings are equal/);
  const independentlyEqual = spatialPressure([setup, "Upstream tap: 400 Pa. Downstream tap: 400 Pa.", question]);
  assert.match(independentlyEqual?.detail ?? "", /readings are equal/);
});

test("negated role, compound torque and partial thousands do not bind as force readings", () => {
  for (const [clause, shape] of [
    ["Not the opposing load: 140 N.", ["UNCONFIRMED"]],
    ["The opposing load is 140 N m.", []],
    ["1,400 newtons of opposing load.", []],
  ] as const) {
    assert.deepEqual(bindPhysicalMeasurements([clause], "opposing load", "force").map(reading => reading.kind), shape);
  }
});

test("swapped absolute and gauge references preclude a numerical span in either role order", () => {
  const setup = "The taps directly bracketed the screen. Both gauges were measured together and zeroed to room air.";
  for (const readings of [
    "The downstream tap was at 32 kPa gauge. The upstream tap was at 48 kPa absolute.",
    "The upstream tap was at 48 kPa gauge. The downstream tap was at 32 kPa absolute.",
  ]) {
    const result = spatialPressure([setup, readings, "What pressure drop is valid?"]);
    assert.match(result?.detail ?? "", /common gauge zero or pressure reference/);
    assert.doesNotMatch(result?.detail ?? "", /16 kPa/);
  }
});

test("a negated matched event cannot verify a force margin", () => {
  const result = pressureBalance([
    "Effective area: 3 cm². Differential pressure: 600 kPa while applying. Opposing load was 110 N. Readings were not measured simultaneously.",
    "What force margin does the piston have against the load?",
  ]);
  assert.match(result?.nextChecks.join(" ") ?? "", /same commanded event/);
  assert.doesNotMatch(result?.detail ?? "", /70 N/);
});

import { projectPhysicalContext } from "../modules/mechanic-intelligence/domain/physical-measurement-binding";
test("shared measurement conditions belong to their own physical axis", () => {
  const contexts = projectPhysicalContext([
    "A single acquisition timestamp and a shared calibrated pressure datum.",
    "The same recorded pressure does not establish a common gauge reference.",
    "Both probes used the same gauge housing but different references.",
    "One acquisition event with an unverified pressure zero.",
  ]);
  assert.deepEqual(contexts.map(c => [c.matchedEvent,c.matchedReference]),[[true,true],[false,false],[false,false],[true,false]]);
});
