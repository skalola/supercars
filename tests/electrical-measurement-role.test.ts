import assert from "node:assert/strict";
import test from "node:test";
import { investigateEngineeringObjectives } from "../modules/mechanic-intelligence/domain/investigate-engineering-objectives";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";

test("binds decimal measurements and descriptive ratings to their own source spans in either order", () => {
  for (const [text, expected] of [
    ["The pump current was 2.4 A, per the meter, and 11 A per the motor label.", [["2.4 A", "MEASUREMENT"], ["11 A", "RATING"]]],
    ["The relay label lists 16 A while the motor measured 4 A.", [["16 A", "RATING"], ["4 A", "MEASUREMENT"]]],
    ["The heater takes 2 A measured on a bench with a fuse marked 15 A.", [["2 A", "MEASUREMENT"], ["15 A", "RATING"]]],
    ["The nameplate current of 8 A and the measured fan current of 2 A are recorded separately.", [["8 A", "RATING"], ["2 A", "MEASUREMENT"]]],
    ["The current measured through the fuse was 2 A.", [["2 A", "MEASUREMENT"]]],
    ["The label on the motor lists current capacity as 18 A.", [["18 A", "RATING"]]],
    ["The breaker configured to trip at 8 A protects the motor.", [["8 A", "RATING"]]],
  ] as const) {
    const observations = describeProblem([text]).observations;
    assert.deepEqual(observations.map(q => [q.quote, q.role]), expected);
    assert.ok(observations.every(q => q.quote === text.slice(q.start, q.end)));
  }
});

test("each audience withholds power when only a descriptive rating is present", () => {
  for (const descriptor of [
    "The fuse size for the pump is 20 A.",
    "The protection setting for the pump is 20 A.",
    "The nameplate current of 20 A is recorded in the notes.",
    "The label on the pump lists its rating as 20 A.",
  ]) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const result = investigateEngineeringObjectives({
        turns: [descriptor + " The pump terminals measured 12 V. What is the pump power?"],
        audience, stage: "G", allowMeasurementTools: true,
      });
      assert.equal(result?.status, "MISSING_EVIDENCE");
      assert.deepEqual(result.calculations, []);
      assert.match(result.detail, /current through the load|current through the same load/);
    }
  }
});

test("a later fuse rating in the same clause cannot displace a real load measurement", () => {
  for (const [amps, rating, volts] of [[2, 15, 12], [3, 11, 8], [1.5, 9, 16]]) {
    const text = `The fan takes ${amps} A measured on a bench with a fuse marked ${rating} A. At the same operating point the fan terminals measured ${volts} V. Calculate the fan power.`;
    for (const audience of ["OWNER", "SHOP"] as const) {
      const result = investigateEngineeringObjectives({ turns: [text], audience, stage: "G", allowMeasurementTools: true });
      assert.equal(result?.status, "VALIDATED");
      assert.deepEqual(result.calculations.map(calc => "value" in calc ? [calc.value, calc.unit] : null), [[amps * volts, "W"]]);
      assert.equal(result.calculations.some(calc => calc.args.includes("q1")), false);
    }
  }
});

test("descriptive rated quantities immediately before the second reading retain their role in shared clauses", () => {
  for (const descriptor of [
    "rated current 6 A", "rated current draw of 6 A", "nameplate amperage: 6 A",
    "rated draw is 6 A", "datasheet lists a rated current draw of 6 A", "rated to draw 6 A",
  ]) {
    const report = `The pump measured 14 V under load with a ${descriptor}.`;
    const observations = describeProblem([report]).observations;
    assert.deepEqual(observations.map(q => [q.quote, q.role]), [["14 V", "MEASUREMENT"], ["6 A", "RATING"]]);
    for (const audience of ["OWNER", "SHOP"] as const) {
      const result = investigateEngineeringObjectives({
        turns: [report + " Calculate the pump power."], audience, stage: "G", allowMeasurementTools: true,
      });
      assert.equal(result?.status, "MISSING_EVIDENCE", descriptor);
      assert.deepEqual(result.calculations, []);
    }
  }
  const actual = describeProblem(["The pump measured 14 V and the actual current draw was 6 A."]).observations;
  assert.deepEqual(actual.map(q => q.role), ["MEASUREMENT", "REPORTED"]);
});
