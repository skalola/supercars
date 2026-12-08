import assert from "node:assert/strict";
import test from "node:test";
import { engineeringObservations } from "../modules/mechanic-intelligence/domain/engineering-perception";
import { generalExplanationKind } from "../modules/mechanic-intelligence/domain/general-engineering-explanation";

test("shared-unit measurements retain every value and original source span across components", () => {
  for (const [component, unit] of [["shaft", "mm"], ["pump outlet", "kPa"], ["test connector", "mV"]]) {
    for (const values of [[3, 8, 2], [8, 2, 3], [0.02, 0.07, 0.04]]) {
      const text = "The " + component + " measures " + values.join(", ") + " " + unit + ".";
      const rows = engineeringObservations([text]);
      assert.deepEqual(rows.map(r => r.value), values);
      assert.deepEqual(rows.map(r => r.seriesPosition), [1,2,3]);
      assert.ok(rows.every(r => r.unit === unit && text.slice(r.start, r.end) === r.quote));
    }
  }
});

test("interpretation of a performed intervention never falls back to freeform theory", () => {
  for (const component of ["coil","valve","sensor"]) {
    assert.equal(generalExplanationKind(["We exchanged the " + component + " assemblies. What does the result tell us?"]), null);
  }
  assert.equal(generalExplanationKind(["The controller commanded the pump on. What does the request alone prove?"]), null);
  assert.equal(generalExplanationKind(["Explain how a hydraulic pump produces flow."]), "THEORY");
});

import { describeOrderedReadings } from "../modules/mechanic-intelligence/domain/ordered-readings";

test("sample statistics do not establish service eligibility across different dimensions", () => {
  for (const [component, unit] of [["pressure plate","mm"],["pump outlet","kPa"],["output terminal","mV"]]) {
    const report = "The " + component + " measured 4, 9 and 7 " + unit + ".";
    const result = describeOrderedReadings(report, "What is the spread, and can it remain in service?");
    assert.match(result?.title ?? "", new RegExp("5 " + unit));
    assert.match(result?.detail ?? "", /applicable inspection procedure, service limits/);
    assert.equal(describeOrderedReadings(report, "What is the spread, and what was the engine speed?"), undefined);
  }
});

test("numeric answer alternatives cannot become operands or revise a previous observation", () => {
  for (const punctuation of [".", ")"]) {
    const turns = ["The left lamp measured 3 V.", "A resistor draws 2 A and has 4 ohms. What voltage follows? A" + punctuation + " 8 V B" + punctuation + " correction: 12 V"];
    assert.deepEqual(engineeringObservations(turns).map(r => r.value), [3,2,4]);
  }
});
