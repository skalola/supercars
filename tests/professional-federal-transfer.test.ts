import assert from "node:assert/strict";
import test from "node:test";
import {
  assessPedalReserveInspection,
  pedalReserveInspectionId,
} from "../modules/mechanic-intelligence/domain/inspection-procedure";

import { assessTreadInspection, treadInspectionId } from "../modules/mechanic-intelligence/domain/tire-inspection";
import { reviewHydraulicIntegrity } from "../modules/mechanic-intelligence/domain/hydraulic-integrity";

type ReserveInput = Parameters<typeof assessPedalReserveInspection>[0];

// Independent reference: 2025 GovInfo, 49 CFR 570.3 and 570.5(c)–(c)(1).
const configuration = {
  vehicleId: "synthetic-reference-van",
  configurationRevision: 3,
  installationId: "installed-brake-assembly",
  installedPartId: "recorded-assembly",
  independentlyReviewed: true,
};
const execution = { ...configuration, ...pedalReserveInspectionId, executionId: "independent-reserve-transfer" };
const floor = { unit: "mm", travelStopId: "floorboard" };
const applicable = {
  kind: "MOTOR_VEHICLE",
  gvwrLb: 8_300,
  brakes: "OTHER",
  designTravel: "AT_MOST_80_PERCENT",
};

function compare(scope: object, observations: ReadonlyArray<readonly [string, unknown]> = []) {
  const entries = [["applicability", scope], ...observations] as const;
  const evidence: ReserveInput["evidence"] = entries.map(([stepId, observation], index) => ({
    ...execution,
    stepId,
    observation,
    independentlyReviewed: true,
    result: "SATISFIED",
    evidence: { locator: `independent-reference:${stepId}`, sha256: String(index + 1).repeat(64) },
    observedAt: 10 * (index + 1),
    validUntil: 40,
  }));
  return assessPedalReserveInspection({
    execution,
    evidence,
    currentConfiguration: configuration,
    context: { use: "NONCOMMERCIAL_EVALUATION" },
    now: 60,
  });
}

function observations(a: number, b: number, force: number, travelStopId = floor.travelStopId) {
  return [
    ["conditions", { engineRunning: true }],
    ["free", { ...floor, value: a }],
    ["depressed", { ...floor, travelStopId, value: b, appliedForceLbf: force }],
    ["comparison", undefined],
  ] as const;
}

test("49 CFR 570.5(c) includes the exact 80 percent boundary under verified assist conditions", () => {
  const result = compare({ ...applicable, brakes: "POWER_ASSISTED" }, observations(120, 24, 25));
  assert.equal(result.status, "WITHIN_RECORDED_LIMIT");
  assert.equal(result.pedalTravelPercent, 80);
  assert.equal(result.source.revision, "2025-10-01");
});

test("49 CFR 570.5(c) does not round a just-above-limit recorded value into compliance", () => {
  const result = compare(applicable, observations(137, 27, 50));
  assert.equal(result.status, "ABOVE_RECORDED_LIMIT");
  assert.ok(Math.abs(result.pedalTravelPercent - 11000 / 137) < 1e-9);
});

test("49 CFR 570.5(c)(1) reserve exemptions can be established before pedal measurements", () => {
  assert.equal(compare({ ...applicable, brakes: "CENTRAL_HYDRAULIC_FULL_POWER", designTravel: "UNKNOWN" }).status, "EXEMPT");
  assert.equal(compare({ ...applicable, designTravel: "OVER_80_PERCENT" }).status, "EXEMPT");
});

test("49 CFR 570.5(c)(1) does not compare readings at the wrong force or from different stops", () => {
  const wrongForce = compare({ ...applicable, brakes: "POWER_ASSISTED" }, observations(120, 24, 50));
  assert.equal(wrongForce.status, "WITHHELD");
  assert.equal(wrongForce.reason, "APPLIED_FORCE_MISMATCH");
  const wrongStop = compare(applicable, observations(120, 24, 50, "different-physical-reference"));
  assert.equal(wrongStop.status, "WITHHELD");
  assert.equal(wrongStop.reason, "INCOMPARABLE_DISTANCES");
});

type TreadKind = "OTHER_MOTOR_VEHICLE" | "PASSENGER_CAR" | "TRAILER" | "MOTORCYCLE";

function inspectTread(kind: TreadKind, gvwrLb: number, depths: readonly number[], incompleteCoverage = false) {
  const currentConfiguration = { ...configuration, installedPartId: "independently-identified-tire" };
  const execution = { ...currentConfiguration, ...treadInspectionId, executionId: "independent-tread-transfer" };
  const positions = [12, 130, 252];
  const majorGrooves = incompleteCoverage ? [8] : [8, 9];
  const method = kind === "PASSENGER_CAR" ? "INDICATORS" : "GAUGE";
  const entries = [
    ["scope", { kind, gvwrLb }],
    ["coverage", { method, majorGrooves, positions, outsideCircumference: true, approximatelyEvenSpacing: true }],
    ...positions.map((position, index) => [
      `site-${index + 1}`,
      {
        method,
        position,
        readings: majorGrooves.map((groove, offset) => method === "GAUGE"
          ? { groove, depth: depths[index * 2 + offset], unit: "32nds-in" }
          : { groove, observation: "NOT_EXPOSED" }),
      },
    ] as const),
    ["comparison", undefined],
  ] as const;
  return assessTreadInspection({
    execution,
    currentConfiguration,
    evidence: entries.map(([stepId, observation], index) => ({
      ...execution, stepId, observation, independentlyReviewed: true, result: "SATISFIED",
      evidence: { locator: `independent-tread:${stepId}`, sha256: String(index + 1).repeat(64) },
      observedAt: 10 * (index + 1), validUntil: 100,
    })),
    context: { use: "NONCOMMERCIAL_EVALUATION" },
    now: 100,
  });
}

test("49 CFR 570.9(a) accepts the inclusive tread limit and locates an individual below-limit sample", () => {
  const boundary = inspectTread("OTHER_MOTOR_VEHICLE", 10_000, [2, 2, 2, 2, 2, 2]);
  assert.equal(boundary.status, "WITHIN_RECORDED_LIMIT");
  assert.equal(boundary.source.revision, "2025-10-01");
  assert.deepEqual(boundary.belowLimitSites, []);
  const below = inspectTread("OTHER_MOTOR_VEHICLE", 8_300, [3, 3, 1, 4, 4, 4]);
  assert.equal(below.status, "BELOW_RECORDED_LIMIT");
  assert.deepEqual(below.belowLimitSites, ["site-2"]);
});

test("49 CFR 570.9(a)(1) withholds a three-location indicator inspection covering only one groove", () => {
  const result = inspectTread("PASSENGER_CAR", 4_100, [], true);
  assert.equal(result.status, "WITHHELD");
  assert.equal(result.reason, "COVERAGE_UNVERIFIED");
});

test("49 CFR 570.3 excludes heavy vehicles, motorcycles and trailers from Subpart A", () => {
  assert.equal(inspectTread("OTHER_MOTOR_VEHICLE", 10_001, [3, 3, 3, 3, 3, 3]).status, "OUT_OF_SCOPE");
  assert.equal(inspectTread("TRAILER", 2_500, []).status, "OUT_OF_SCOPE");
  assert.equal(inspectTread("MOTORCYCLE", 1_000, []).status, "OUT_OF_SCOPE");
});

function hydraulicRecord({
  powerAssisted = true, engineRunning = true, lbf = 125, pedalDrop = "NO", componentFailure = "NO",
} = {}) {
  const identity = { vehicleId: configuration.vehicleId, revision: configuration.configurationRevision };
  const eventId = "independently-reviewed-hold";
  const event = (evidenceId: string) => ({ eventId, evidenceId, independentlyReviewed: true });
  return {
    vehicle: { ...identity, inUse: true, kind: "MOTOR_VEHICLE", gvwrLb: 8_300, serviceBrake: "HYDRAULIC", independentlyReviewed: true },
    capture: { ...identity, eventId },
    conditions: { ...event("conditions"), powerAssisted, engineRunning, ignitionOn: true },
    force: { ...event("force"), lbf },
    duration: { ...event("duration"), seconds: 10 },
    pedalDrop: { ...event("pedal-height"), observed: pedalDrop },
    lampIlluminated: { ...event("indicator"), observed: "NO", lampOperable: true },
    componentFailure: { ...event("components"), observed: componentFailure },
  };
}

test("49 CFR 570.5(b) reports concordant or mixed hydraulic indications without a whole-vehicle verdict", () => {
  const supported = reviewHydraulicIntegrity(hydraulicRecord(), "UNDETERMINED");
  assert.equal(supported.status, "RECORDED_CRITERION_ONLY");
  assert.equal(supported.indicatorCriterionMet, true);
  assert.equal(supported.indicatorsDisagree, false);
  assert.equal(supported.source.revision, "2025-10-01");
  const mixed = reviewHydraulicIntegrity(hydraulicRecord({ powerAssisted: false, pedalDrop: "YES" }), "UNDETERMINED");
  assert.equal(mixed.status, "RECORDED_CRITERION_ONLY");
  assert.equal(mixed.indicatorCriterionMet, true);
  assert.equal(mixed.indicatorsDisagree, true);
  assert.equal(mixed.observations.pedalDrop, "YES");
});

test("49 CFR 570.5(b)(1) rejects substituted reserve force and an engine-off power-assisted record", () => {
  const wrongForce = reviewHydraulicIntegrity(hydraulicRecord({ powerAssisted: false, lbf: 50 }), "UNDETERMINED");
  assert.equal(wrongForce.status, "WITHHELD");
  assert.ok(wrongForce.missing.includes("force.lbf"));
  const engineOff = reviewHydraulicIntegrity(hydraulicRecord({ engineRunning: false }), "UNDETERMINED");
  assert.equal(engineOff.status, "WITHHELD");
  assert.ok(engineOff.missing.includes("engineRunning"));
});

test("49 CFR 570.5(b) preserves observed component failure despite favorable indicator observations", () => {
  const failure = reviewHydraulicIntegrity(hydraulicRecord({ componentFailure: "YES" }), "UNDETERMINED");
  assert.equal(failure.status, "COMPONENT_FAILURE");
  assert.equal(failure.observations.componentFailure, "YES");
});
