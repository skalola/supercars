import assert from "node:assert/strict";
import test from "node:test";
import { describeProblem } from "../modules/mechanic-intelligence/domain/physics/problem";
import { incompatiblePublishedQuantity } from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

test("an electrical rating cannot become an operating operand through subtraction", () => {
  const reports = ["The supply current measures 18 A and the current rating for the accessory is 10 A. Calculate the remaining current."];
  const result = { op: "subtract", args: ["q0", "q1"], unit: "A", value: 8 };
  assert.deepEqual(describeProblem(reports).observations.map(operand => operand.role), ["REPORTED", "RATING"]);
  assert.match(incompatiblePublishedQuantity(reports, [result])?.detail ?? "", /does not establish operating current/);
  const measured = ["The supply current measures 18 A and the current through the accessory measures 10 A. Calculate the remaining current."];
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
