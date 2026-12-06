import assert from "node:assert/strict";
import test from "node:test";
import {
  applicableEngineeringTools, calculateEngineering, engineeringAudiences,
  ENGINEERING_DISCOVERY_LIMITS, toolCatalog,
} from "../modules/mechanic-intelligence/domain/engineering-tools";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";

test("every formula describes its typed execution contract", () => {
  assert.equal(new Set(toolCatalog.map(t => t.id)).size, toolCatalog.length);
  for (const tool of toolCatalog) {
    assert.equal(tool.version, 1);
    assert.equal(tool.kind, "formula");
    assert.equal(tool.maxOperands, tool.inputs.length);
    assert.ok(tool.maxOperands >= 1 && tool.maxOperands <= 3);
    assert.ok(tool.applicability && tool.evidence && tool.safety && tool.purpose && tool.equation);
    assert.ok(tool.outputUnit && tool.outputSchema.value && tool.restrictions);
    assert.ok(tool.failureReasons.includes("INVALID_OUTPUT_UNIT"));
    assert.deepEqual(tool.audiences, engineeringAudiences);
    assert.equal(calculateEngineering(tool.id, []).reason, "UNKNOWN_TOOL_OR_MISSING_INPUT");
  }
});

test("shared discovery ignores unknown units and nonfinite readings and bounds the work", () => {
  const invalid = [{ value: Infinity, unit: "V" }, { value: 5, unit: "invalid" }, { value: 3, unit: "invalid" }];
  const reading = { value: 3, unit: "V" };
  for (const role of engineeringAudiences) {
    assert.deepEqual(applicableEngineeringTools(invalid, role), []);
    assert.deepEqual(applicableEngineeringTools([...invalid, reading], role).map(t => t.id), ["convert"]);
    assert.deepEqual(applicableEngineeringTools(Array(ENGINEERING_DISCOVERY_LIMITS.maxReadings + 1).fill(reading), role), []);
    const request = "At the same load the heater has 10 V across it and draws 3 A. What power is it using?";
    assert.deepEqual(planChoices([request], role).choices, ["power q0 q1"]);
    assert.deepEqual(planChoices(["It whistles when cold. What could cause that?"], role).choices, []);
  }
});
