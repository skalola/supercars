import assert from "node:assert/strict";
import test from "node:test";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";
import { incompatiblePublishedQuantity } from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

test("an electrical rating cannot become an operating operand through subtraction", () => {
  const reports = ["The supply current measures 18 A and the current rating for the accessory is 10 A. Calculate the remaining current."];
  const result = { op: "subtract", args: ["q0", "q1"], unit: "A", value: 8 };
  assert.deepEqual(describeProblem(reports).observations.map(operand => operand.role), ["REPORTED", "RATING"]);
  assert.match(incompatiblePublishedQuantity(reports, [result])?.detail ?? "", /does not establish operating current/);
  const measured = ["The circuit has only two outgoing branches. The supply current measures 18 A flowing from node A to node B and the accessory current measures 10 A flowing from node A to node B. Calculate the remaining current."];
  assert.equal(incompatiblePublishedQuantity(measured, [result]), undefined);
});

test("electrical magnitudes do not establish a signed difference", () => {
  const result = { op: "subtract", args: ["q0", "q1"], unit: "V", value: 1.8 };
  const measurement = "The meter recorded only the magnitudes: 4.1 V and 2.3 V.";
  assert.match(incompatiblePublishedQuantity([`${measurement} What is the signed voltage difference?`], [result])?.detail ?? "", /polarity/);
  assert.equal(incompatiblePublishedQuantity([`${measurement} What is the difference between the voltage magnitudes?`], [result]), undefined);
  assert.equal(incompatiblePublishedQuantity(["The nodes measured +4.1 V and +2.3 V relative to the same return. What is the signed voltage difference?"], [result]), undefined);
});

test("every separate named voltage objective requires its own target in the receipt", () => {
  const turns = ["A 12 V source supplies R1 and R2 in series. Calculate the voltage drops across R1 and R2."];
  const left = { op: "branch_voltage", unit: "V", value: 4, voltageTarget: { branch: "R1" } };
  const right = { op: "branch_voltage", unit: "V", value: 8, voltageTarget: { branch: "R2" } };
  assert.match(incompatiblePublishedQuantity(turns, [left])?.detail ?? "", /across R2/);
  assert.match(incompatiblePublishedQuantity(turns, [left, { unit: "V", value: 8 }])?.detail ?? "", /across R2/);
  assert.match(incompatiblePublishedQuantity(turns, [left, { ...left, value: 8 }])?.detail ?? "", /across R2/);
  assert.equal(incompatiblePublishedQuantity(turns, [left, right]), undefined);
  assert.match(incompatiblePublishedQuantity(["A 12 V source supplies a circuit. Calculate both voltage drops."], [left, right])?.detail ?? "", /Identify each/);
  assert.equal(incompatiblePublishedQuantity(["What is the voltage across R2 from node A to node B?"], [right]), undefined);
  assert.equal(incompatiblePublishedQuantity(["Calculate the total voltage drop across R1 and R2 combined."],
    [{ op: "add", unit: "V", value: 12 }]), undefined);
});

test("reversed polarity does not establish the requested directed voltage", () => {
  const turns = ["Calculate voltage from node A to node B and from node B to node C."];
  const first = { op: "branch_voltage", unit: "V", value: 4, voltageTarget: { basis: "SIGNED", from: "A", to: "B" } };
  const second = { op: "branch_voltage", unit: "V", value: 8, voltageTarget: { basis: "SIGNED", from: "B", to: "C" } };
  const reversed = { ...second, voltageTarget: { basis: "SIGNED", from: "C", to: "B" } };
  assert.match(incompatiblePublishedQuantity(turns, [first, reversed])?.detail ?? "", /from B to C/);
  assert.equal(incompatiblePublishedQuantity(turns, [first, second]), undefined);
});

test("current differences cannot infer operating flow from unbound magnitudes", () => {
  const result = { op: "difference", args: ["q0", "q1"], unit: "A", value: 2 };
  const report = "The meter displayed 8 A and 6 A.";
  assert.match(incompatiblePublishedQuantity([`${report} What is the remaining current?`], [result])?.detail ?? "", /current direction/);
  assert.equal(incompatiblePublishedQuantity([`${report} What is the difference between the two current magnitudes?`], [result]), undefined);
  assert.equal(incompatiblePublishedQuantity(["Both runs used the same conductor. The first run had +8 A with positive direction from node A to node B. The second run had +6 A with positive direction from node A to node B. What is the signed current difference from node A to node B?"], [result]), undefined);
  assert.match(incompatiblePublishedQuantity(["The first run had +8 A with positive direction from node A to node B. The second run had +6 A with positive direction from node B to node A. What is the signed current difference from node A to node B?"], [result])?.detail ?? "", /shared positive direction/);
});

test("a direct directional current requires an observed orientation", () => {
  const result = { op: "current", args: ["q0"], unit: "A", value: 4 };
  assert.match(incompatiblePublishedQuantity(["The clamp measured 4 A. Which direction does current flow?"], [result])?.detail ?? "", /current direction/);
  const bound = ["The branch current measures 4 A flowing from node A to node B. What is the signed current from node A to node B?"];
  assert.equal(incompatiblePublishedQuantity(bound, [result]), undefined);
  assert.match(incompatiblePublishedQuantity(bound, [{ ...result, value: -4 }])?.detail ?? "", /current direction/);
  assert.equal(incompatiblePublishedQuantity(["The clamp measured 4 A. What is the current magnitude?"], [result]), undefined);
});

test("an unlabeled subset of several reported voltages cannot prove terminal coverage", () => {
  const result = { op: "difference", args: ["q0", "q1"], unit: "V", value: 2 };
  const report = "The voltage readings were 12 V, 10 V, 9 V and 2 V.";
  assert.match(incompatiblePublishedQuantity([`${report} What is the voltage drop?`], [result])?.detail ?? "", /two requested terminals/);
  assert.match(incompatiblePublishedQuantity([`${report} How much potential was lost along the path?`], [result])?.detail ?? "", /two requested terminals/);
  assert.match(incompatiblePublishedQuantity([`${report} Calculate what the meter should show across the path.`], [result])?.detail ?? "", /two requested terminals/);
  const named = ["The nodes read 12 V at A and 10 V at B to the same return. C reads 9 V and D reads 2 V. What is the voltage drop from node A to node B?"];
  assert.equal(incompatiblePublishedQuantity(named, [result]), undefined);
  assert.match(incompatiblePublishedQuantity(named, [{ ...result, args: ["q2", "q3"] }])?.detail ?? "", /two requested terminals/);
});

test("paired arithmetic requires complete distinct changes within their source fragments", () => {
  const turns = ["Input fell from 15 V to 8 V. Output fell from 10 V to 6 V. What are both differences?"];
  const input = { op: "difference", args: ["q0", "q1"], unit: "V", value: 7 };
  const output = { op: "difference", args: ["q2", "q3"], unit: "V", value: 4 };
  assert.equal(incompatiblePublishedQuantity(turns, [input, output]), undefined);
  assert.ok(incompatiblePublishedQuantity(turns, [input]));
  assert.ok(incompatiblePublishedQuantity(turns, [input, input]));
  assert.ok(incompatiblePublishedQuantity(turns, [
    { ...input, args: ["q0", "q2"] }, { ...output, args: ["q1", "q3"] },
  ]));
});

test("generic Kirchhoff wording cannot turn unbound magnitudes into a signed current", () => {
  const result = { op: "difference", args: ["q0", "q1"], unit: "A", value: 2 };
  const observed = "Three leads at a junction have two clamp readings of 8 A and 6 A, with no recorded directions.";
  assert.match(incompatiblePublishedQuantity([`${observed} What does Kirchhoff's rule give for the remaining lead?`], [result])?.detail ?? "", /current direction/);
  assert.match(incompatiblePublishedQuantity([`${observed} What is the signed difference between those magnitudes?`], [result])?.detail ?? "", /current direction/);
  assert.equal(incompatiblePublishedQuantity([`${observed} What is the arithmetic difference between those magnitudes?`], [result]), undefined);
  assert.equal(incompatiblePublishedQuantity(["The permitted range is 2 to 8 A. What is the spread of this allowed range?"],
    [{ op: "difference", unit: "A", value: 6 }]), undefined);
});
