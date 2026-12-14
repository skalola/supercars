import assert from "node:assert/strict";
import test from "node:test";
import { assessPedalReserveInspection, pedalReserveInspectionId, pedalReserveInspectionSource }
  from "../modules/mechanic-intelligence/domain/inspection-procedure";

type Input = Parameters<typeof assessPedalReserveInspection>[0];
type Receipt = Input["evidence"][number];
const configuration = {
  vehicleId: "synthetic-inspected-vehicle", configurationRevision: 2,
  installationId: "synthetic-brake-installation", installedPartId: "synthetic-service-brake",
};
const execution = { ...configuration, ...pedalReserveInspectionId, executionId: "inspection-22" };
const scope = { kind: "MOTOR_VEHICLE", gvwrLb: 10_000, brakes: "POWER_ASSISTED", designTravel: "AT_MOST_80_PERCENT" };
const readings = { unit: "mm", travelStopId: "floor-reference" };
const evidence: Receipt[] = ([
  ["applicability", scope],
  ["conditions", { engineRunning: true }],
  ["free", { ...readings, value: 100 }],
  ["depressed", { ...readings, value: 20, appliedForceLbf: 25 }],
  ["comparison", undefined],
] as const).map(([stepId, observation], index) => ({
  ...execution, stepId, observation, independentlyReviewed: true, result: "SATISFIED",
  evidence: { locator: `synthetic-inspection:${stepId}`, sha256: String(index + 1).repeat(64) },
  observedAt: 10 * (index + 1), validUntil: 40,
}));
const verify = (receipts: readonly Receipt[] = evidence, overrides: Partial<Input> = {}) =>
  assessPedalReserveInspection({
    execution, evidence: receipts, currentConfiguration: { ...configuration, independentlyReviewed: true },
    now: 60, context: { use: "NONCOMMERCIAL_EVALUATION" }, ...overrides,
  });
const replace = (step: string, observation: unknown, patch: Partial<Receipt> = {}) =>
  evidence.map(row => row.stepId === step ? { ...row, observation, ...patch } : row);

function reason(result: ReturnType<typeof verify>) {
  if (result.status !== "WITHHELD") assert.fail(`Expected WITHHELD, received ${result.status}`);
  return result.reason;
}

test("the 80 percent boundary is inclusive and the comparison is revision pinned", () => {
  const result = verify(evidence.slice().reverse());
  assert.equal(result.status, "WITHIN_RECORDED_LIMIT");
  if (result.status !== "WITHIN_RECORDED_LIMIT") return;
  assert.equal(result.pedalTravelPercent, 80);
  assert.equal(result.source, pedalReserveInspectionSource);
  assert.equal(result.source.rights, "US_GOVERNMENT_REGULATORY_TEXT");
  const above = verify(replace("depressed", { ...readings, value: 19.9, appliedForceLbf: 25 }));
  assert.equal(above.status, "ABOVE_RECORDED_LIMIT");
});

test("scope uses GVWR, excludes motorcycles and trailers and preserves published exemptions", () => {
  for (const alternative of [{ gvwrLb: 10_001 }, { kind: "MOTORCYCLE" }, { kind: "TRAILER" }]) {
    assert.equal(verify(replace("applicability", { ...scope, ...alternative }).slice(0, 1)).status, "OUT_OF_SCOPE");
  }
  for (const alternative of [{ brakes: "CENTRAL_HYDRAULIC_FULL_POWER" }, { designTravel: "OVER_80_PERCENT" }]) {
    assert.equal(verify(replace("applicability", { ...scope, ...alternative }).slice(0, 1)).status, "EXEMPT");
  }
  assert.equal(verify(replace("applicability", { ...scope, designTravel: "UNKNOWN" })).status, "WITHHELD");
  assert.equal(verify(replace("applicability", { ...scope, gvwrLb: "10000" })).status, "WITHHELD");
});

test("the scoped brake system determines force and whether the engine must operate", () => {
  assert.equal(reason(verify(replace("conditions", { engineRunning: false }))), "OPERATING_CONDITION_UNVERIFIED");
  assert.equal(reason(verify(replace("depressed", { ...readings, value: 20, appliedForceLbf: 50 }))), "APPLIED_FORCE_MISMATCH");
  const other = evidence.map(receipt => receipt.stepId === "applicability" ? { ...receipt, observation: { ...scope, brakes: "OTHER" } }
    : receipt.stepId === "conditions" ? { ...receipt, observation: { engineRunning: false } }
    : receipt.stepId === "depressed" ? { ...receipt, observation: { ...readings, value: 20, appliedForceLbf: 50 } } : receipt);
  assert.equal(verify(other).status, "WITHIN_RECORDED_LIMIT");
});

test("missing, expired, substituted and historical conditions prevent completion", () => {
  for (const step of ["applicability", "conditions", "free", "depressed", "comparison"]) {
    assert.equal(verify(evidence.filter(receipt => receipt.stepId !== step)).status, "WITHHELD", step);
  }
  for (const patch of [{ validUntil: 39 }, { stepId: "warning-lamp-checked" }, { executionId: "previous-inspection" }]) {
    assert.equal(verify(replace("conditions", { engineRunning: true }, patch)).status, "WITHHELD");
  }
  assert.equal(verify(replace("comparison", undefined, { result: "UNKNOWN" })).status, "WITHHELD");
});

test("the distance pair must describe the same travel stop and unit", () => {
  for (const observation of [
    { ...readings, travelStopId: "different-reference", value: 20, appliedForceLbf: 25 },
    { ...readings, unit: "in", value: 20, appliedForceLbf: 25 },
    { ...readings, value: 120, appliedForceLbf: 25 },
  ]) assert.equal(reason(verify(replace("depressed", observation))), "INCOMPARABLE_DISTANCES");
  assert.equal(reason(verify(replace("free", { ...readings, value: 0 }))), "INVALID_FREE_DISTANCE");
  assert.equal(reason(verify(replace("depressed", { pedalTravelPercent: 35 }))), "INVALID_DEPRESSED_DISTANCE");
});

test("the evaluation procedure cannot authorize public or commercial results", () => {
  for (const use of ["PUBLIC_ASSISTANT", "COMMERCIAL_API"] as const) {
    assert.equal(verify(evidence, { context: { use } }).status, "WITHHELD");
  }
});
