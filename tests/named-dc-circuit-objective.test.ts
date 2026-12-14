import assert from "node:assert/strict";
import test from "node:test";
import { investigateEngineeringObjectives } from "../modules/mechanic-intelligence/domain/investigate-engineering-objectives";
import { networkRequest } from "../modules/mechanic-intelligence/domain/physics/network-request";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";

const source = "The DC source applies 12 V between A and C.";
const branches = "R1 is 2 ohms from A to B. R2 is 4 ohms from B to C.";
const numericalValue = (calculation: { value?: number } | object | undefined) =>
  calculation && "value" in calculation ? calculation.value : undefined;
const evaluate = (ask: string, report = source + " " + branches) => networkRequest(describeProblem([report + " " + ask]));

test("a complete labeled network supports source current and the resistor voltage objective", () => {
  for (const [report, value] of [
    [source + " " + branches, 8],
    ["The DC supply applies 18 V between A and C. R1 connects A to B and is 3 ohms. R2 connects B to C and is 6 ohms.", 12],
  ] as const) {
    const voltage = evaluate("What is the voltage across R2?", report);
    assert.equal(voltage?.status, "VALIDATED");
    assert.equal(voltage.calculations[0].unit, "V");
    assert.equal(numericalValue(voltage.calculations[0]), value);
    assert.match(voltage.detail, /drop magnitude/);
    const current = evaluate("Calculate total current.", report);
    assert.equal(current?.status, "VALIDATED");
    assert.equal(current.calculations[0].unit, "A");
    assert.equal(numericalValue(current.calculations[0]), 2);
  }
  assert.equal(numericalValue(evaluate("What is the voltage across R2 from C to B?")?.calculations[0]), -8);
  assert.equal(numericalValue(evaluate("What is the voltage across R2 from node C to node B?")?.calculations[0]), -8);
  for (const audience of ["OWNER", "SHOP"] as const) {
    for (const [ask, expected] of [["Calculate the voltage across R2.", 8], ["Calculate total current.", 2]] as const) {
      const result = investigateEngineeringObjectives({
        turns: [source + " " + branches + " " + ask], audience, stage: "G", allowMeasurementTools: true,
      });
      assert.equal(result?.status, "VALIDATED");
      assert.deepEqual(result.calculations.map(calculation => "value" in calculation && calculation.value), [expected]);
    }
  }
});

test("named circuit admission retains topology, source, and branch applicability guards", () => {
  for (const result of [
    evaluate("What is the voltage across R4?"),
    evaluate("What is the voltage across R2 from A to B?"),
    evaluate("What is the voltage across R2?", source + " R1 is 2 ohms from A to B. R2 is 4 ohms."),
    evaluate("What is the voltage across R2?", "The DC supply is rated for 12 V between A and C. " + branches),
    evaluate("Calculate total current.", "The 12 V between A and C is the maximum design voltage. " + branches),
    evaluate("Calculate total current.", "I measured 12 V between A and C. " + branches),
  ]) {
    assert.equal(result?.status, "MISSING_EVIDENCE");
    assert.equal(result.calculations.length, 0);
  }
});

test("a bounded pair resolves source current and branch voltage from one independent circuit model", () => {
  for (const [supply, first, second] of [[12, 2, 4], [18, 3, 6], [25, 9, 8], [48, 11, 17]]) {
    const report = `The DC source applies ${supply} V between A and C. R1 is ${first} ohms from A to B. R2 is ${second} ohms from B to C.`;
    const expectedCurrent = supply / (first + second);
    for (const ask of ["Calculate total current and voltage across R2.", "What is the voltage across R2 and the supply current?"]) {
      for (const audience of ["OWNER", "SHOP"] as const) {
        const result = investigateEngineeringObjectives({ turns: [report + " " + ask], audience, stage: "G", allowMeasurementTools: true });
        assert.equal(result?.status, "VALIDATED");
        assert.deepEqual(result.calculations.map(calculation => [calculation.op, "unit" in calculation ? calculation.unit : undefined]), [["supply_current", "A"], ["branch_voltage", "V"]]);
        const expected = [expectedCurrent, second * expectedCurrent];
        assert.ok(result.calculations.every((calculation, index) =>
          "value" in calculation && typeof calculation.value === "number" && Math.abs(calculation.value - expected[index]) < 1e-9));
      }
    }
  }
  const parallel = evaluate("Calculate source current and voltage across R2.", source + " R1 is 2 ohms from A to C. R2 is 4 ohms from A to C.");
  assert.deepEqual(parallel?.calculations.map(numericalValue), [9, 12]);
  for (const unsafeOrIncomplete of [
    evaluate("Calculate source current and voltage across R9."),
    evaluate("Calculate source current and voltage across R2.", "The maximum supply voltage is 12 V between A and C. " + branches),
    evaluate("Calculate source current and voltage across R2.", source + " R1 is 2 ohms from A to B. R2 is 4 ohms."),
  ]) {
    assert.equal(unsafeOrIncomplete?.status, "MISSING_EVIDENCE");
    assert.deepEqual(unsafeOrIncomplete.calculations, []);
  }
});

test("derives residual resistance only for the named counterpart in a fully documented series capture", () => {
  for (const [known, wanted, amps] of [[2, 4, 3], [7, 11, 2], [5, 3, 0.5]]) {
    const topology = "R7 and R9 are the only resistors in the DC series circuit.";
    const values = `In the same capture, the applied voltage was ${(known + wanted) * amps} V, the voltage drop across R7 was ${known * amps} V, and the series current was ${amps} A.`;
    for (const audience of ["OWNER", "SHOP"] as const) {
      const result = investigateEngineeringObjectives({
        turns: [topology + " " + values + " Calculate the resistance of R9."],
        audience, stage: "G", allowMeasurementTools: true,
      });
      assert.equal(result?.status, "VALIDATED");
      assert.deepEqual(result.calculations, [{
        op: "series_residual_resistance", args: ["q0", "q1", "q2"], value: wanted, unit: "ohm",
        formula: "(V_applied − V_other) / I_series", assumption: "Exactly two passive series elements observed at one operating point.",
      }]);
    }
  }
});

test("never substitutes another drop, rating, changed condition, or unknown topology into the series residual", () => {
  const topology = "R7 and R9 are the only resistors in the DC series circuit.";
  const measurements = "In the same capture, the applied voltage was 19 V, the voltage drop across R7 was 7 V, and the series current was 3 A.";
  const ask = "Calculate the resistance of R9.";
  for (const report of [
    "R7 and R9 are in the circuit. " + measurements,
    topology + " A third resistor is in parallel. " + measurements,
    topology + " " + measurements.replace("same capture", "different captures"),
    topology + " " + measurements.replace("the voltage drop across R7", "the circuit voltage drop"),
    topology + " " + measurements.replace("across R7", "across R9"),
    topology + " " + measurements.replace("current was 3 A", "current was rated for 3 A"),
    topology + " " + measurements.replace("19 V", "4 V"),
    topology + " " + measurements.replace("3 A", "0 A"),
  ]) {
    const result = evaluate(ask, report);
    assert.notEqual(result?.status, "VALIDATED");
    assert.equal(result?.calculations.length ?? 0, 0);
  }
});

test("a requested node pair is independent of the solver reference and preserves polarity", () => {
  for (const [volts, first, middle, last] of [[18, 2, 4, 6], [12, 1, 2, 3], [54, 2, 3, 4]]) {
    const report = `The DC source applies ${volts} V between A and D. R1 is ${first} ohms from A to B. R2 is ${middle} ohms from B to C. R3 is ${last} ohms from C to D.`;
    const drop = volts * middle / (first + middle + last);
    for (const [ask, expected] of [
      ["What is the voltage between C and B?", drop],
      ["What is the voltage from C to B?", -drop],
      ["What is the voltage at node C relative to node B?", -drop],
      ["What is the voltage at node B with respect to node C?", drop],
    ] as const) {
      for (const audience of ["OWNER", "SHOP"] as const) {
        const result = investigateEngineeringObjectives({ turns: [report + " " + ask], audience, stage: "G", allowMeasurementTools: true });
        assert.equal(result?.status, "VALIDATED");
        const step = result.calculations[0];
        assert.ok("value" in step && typeof step.value === "number" && Math.abs(step.value - expected) < 1e-9);
        assert.match(JSON.stringify(result.request), /voltageEndpoints/);
      }
    }
  }
});

test("a requested reference cannot be silently replaced by a default node", () => {
  for (const result of [
    evaluate("What is the voltage at node B relative to node Z?"),
    evaluate("What is the voltage between B and B?"),
    evaluate("What is the voltage at node B versus ground?"),
    evaluate("What is the voltage from B to C?", "The supply is rated 12 V between A and C. " + branches),
  ]) {
    assert.equal(result?.status, "MISSING_EVIDENCE");
    assert.deepEqual(result.calculations, []);
  }
});
