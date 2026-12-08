import assert from "node:assert/strict";
import test from "node:test";
import { drivenNetworkObjectives } from "../modules/mechanic-intelligence/domain/physics/driven-network-objectives";
import { incompatiblePublishedQuantity } from "../modules/mechanic-intelligence/domain/physics/verify-published-quantity";

test("bind requested voltage to the selected branch independently of declaration order", () => {
  const report = "A 20 V source drives two resistors of 8 ohm and 2 ohm in series. Calculate supply current and voltage across the 2 ohm resistor.";
  const values = (text:string) => drivenNetworkObjectives([text])?.calculations.map(c=>Math.round(c.value*1000)/1000);
  assert.deepEqual(values(report),[2,4]);
  assert.deepEqual(values(report.replace("in series","in parallel")),[12.5,20]);
  assert.deepEqual(values(report.replace("in series","with unknown wiring")),[]);
});

test("a numeric result in an unrelated dimension cannot complete a compound objective", () => {
  const question = "A DC source drives a load. What is the current, and how much voltage appears across the load?";
  assert.ok(incompatiblePublishedQuantity([question],[{value:5,unit:"ohm"}]));
  assert.ok(incompatiblePublishedQuantity([question],[{value:5,unit:"A"}]));
  assert.equal(incompatiblePublishedQuantity([question],[{value:5,unit:"A"},{value:10,unit:"V"}]),undefined);
});
