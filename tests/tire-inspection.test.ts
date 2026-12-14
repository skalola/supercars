import assert from "node:assert/strict";
import test from "node:test";
import { assessTreadInspection, treadInspectionId, treadInspectionSource }
  from "../modules/mechanic-intelligence/domain/tire-inspection";

type Input = Parameters<typeof assessTreadInspection>[0];
type Receipt = Input["evidence"][number];
const configuration = {
  vehicleId: "fixture-light-vehicle", configurationRevision: 6,
  installationId: "fixture-left-rear", installedPartId: "fixture-tire",
};
const execution = { ...configuration, ...treadInspectionId, executionId: "fixture-inspection-3" };
const coverage = { majorGrooves: [2, 3], outsideCircumference: true, approximatelyEvenSpacing: true, positions: [15, 135, 255] };

function sample(method: "INDICATORS" | "GAUGE", position: number) {
  return { method, position, readings: [2, 3].map(groove => method === "INDICATORS"
    ? { groove, observation: "NOT_EXPOSED" } : { groove, depth: 2, unit: "32nds-in" }) };
}
function fixture(kind = "PASSENGER_CAR", method: "INDICATORS" | "GAUGE" = "INDICATORS"): Receipt[] {
  return ([
    ["scope", { kind, gvwrLb: 10_000 }],
    ["coverage", { ...coverage, method }],
    ["site-1", sample(method, 15)],
    ["site-2", sample(method, 135)],
    ["site-3", sample(method, 255)],
    ["comparison", undefined],
  ] as const).map(([stepId, observation], index) => ({
    ...execution, stepId, observation, independentlyReviewed: true, result: "SATISFIED",
    evidence: { locator: `fixture:${stepId}`, sha256: String(index + 1).repeat(64) },
    observedAt: (index + 1) * 10, validUntil: 50,
  }));
}
const verify = (evidence: readonly Receipt[] = fixture(), overrides: Partial<Input> = {}) =>
  assessTreadInspection({ execution, evidence, currentConfiguration: { ...configuration, independentlyReviewed: true },
    context: { use: "NONCOMMERCIAL_EVALUATION" }, now: 60, ...overrides });
const change = (evidence: readonly Receipt[], stepId: string, patch: Partial<Receipt>) =>
  evidence.map(receipt => receipt.stepId === stepId ? { ...receipt, ...patch } : receipt);
function held(result: ReturnType<typeof verify>) {
  if (result.status !== "WITHHELD") assert.fail(`Expected WITHHELD, received ${result.status}`);
  return result.reason;
}

test("indicators must cover both adjacent major grooves at all three outside positions", () => {
  const good = verify(fixture().reverse());
  assert.equal(good.status, "WITHIN_RECORDED_LIMIT");
  assert.equal(good.source, treadInspectionSource);
  assert.equal(good.source.rights, "US_GOVERNMENT_REGULATORY_TEXT");
  const exposed = sample("INDICATORS", 255);
  exposed.readings[1] = { groove: 3, observation: "EXPOSED" };
  const result = verify(change(fixture(), "site-3", { observation: exposed }));
  if (result.status !== "BELOW_RECORDED_LIMIT") assert.fail(result.status);
  assert.deepEqual(result.belowLimitSites, ["site-3"]);
});

test("a gauge result is inclusive at the exact limit and a low result cannot be averaged away", () => {
  const gauge = fixture("OTHER_MOTOR_VEHICLE", "GAUGE");
  for (const [unit, atLimit, below] of [["mm", 1.5875, 1.5874], ["in", 0.0625, 0.0624], ["32nds-in", 2, 1.999]] as const) {
    const reading = (depth: number) => ({ method: "GAUGE", position: 135, readings: [{ groove: 2, depth, unit },
      { groove: 3, depth: 8, unit: "32nds-in" }] });
    assert.equal(verify(change(gauge, "site-2", { observation: reading(atLimit) })).status, "WITHIN_RECORDED_LIMIT");
    assert.equal(verify(change(gauge, "site-2", { observation: reading(below) })).status, "BELOW_RECORDED_LIMIT");
  }
});

test("scope is pinned to subpart A and cannot be inferred from a tire alone", () => {
  for (const [kind, gvwrLb] of [["PASSENGER_CAR", 10_001], ["MOTORCYCLE", 500], ["TRAILER", 2_000]] as const) {
    assert.equal(verify(change(fixture().slice(0, 1), "scope", { observation: { kind, gvwrLb } })).status, "OUT_OF_SCOPE");
  }
  assert.equal(held(verify(change(fixture(), "scope", { observation: { kind: "UNKNOWN", gvwrLb: 5_000 } }))), "SCOPE_UNVERIFIED");
  assert.equal(held(verify(fixture(), { currentConfiguration: { ...configuration, installedPartId: "substitute", independentlyReviewed: true } })), "CONFIGURATION_MISMATCH");
});

test("omitted and substituted samples or expired coverage withhold completion", () => {
  for (const step of ["scope", "coverage", "site-1", "site-2", "site-3", "comparison"]) {
    assert.equal(verify(fixture().filter(receipt => receipt.stepId !== step)).status, "WITHHELD", step);
  }
  assert.equal(held(verify(change(fixture(), "coverage", { validUntil: 49 }))), "PREREQUISITE_UNSATISFIED");
  assert.equal(held(verify(change(fixture(), "site-3", { executionId: "prior-inspection" }))), "INVALID_EXECUTION_EVIDENCE");
  assert.equal(held(verify(change(fixture(), "site-2", { observation: sample("INDICATORS", 15) }))), "SAMPLE_SUBSTITUTION");
  const wrongGroove = sample("INDICATORS", 135);
  wrongGroove.readings[1].groove = 4;
  assert.equal(held(verify(change(fixture(), "site-2", { observation: wrongGroove }))), "SAMPLE_SUBSTITUTION");
});

test("unverified spacing, nonadjacent grooves, and substituted methods are held", () => {
  for (const patch of [{ approximatelyEvenSpacing: false }, { outsideCircumference: false },
    { positions: [15, 15, 255] }, { majorGrooves: [2, 4] }]) {
    assert.equal(held(verify(change(fixture(), "coverage", { observation: { ...coverage, method: "INDICATORS", ...patch } }))), "COVERAGE_UNVERIFIED");
  }
  assert.equal(held(verify(fixture("PASSENGER_CAR", "GAUGE"))), "METHOD_NOT_QUALIFIED");
  assert.equal(held(verify(change(fixture(), "site-1", { observation: sample("GAUGE", 15) }))), "SAMPLE_SUBSTITUTION");
});

test("inspection evidence stays restricted to offline evaluation and review", () => {
  for (const use of ["PUBLIC_ASSISTANT", "COMMERCIAL_API"] as const) {
    assert.equal(verify(fixture(), { context: { use } }).status, "WITHHELD");
  }
});
