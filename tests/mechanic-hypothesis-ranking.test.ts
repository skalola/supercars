import assert from "node:assert/strict";
import test from "node:test";
import { runSyntheticMechanicRanking } from "@/modules/benchmarking/domain/mechanic-ranking-fixtures";
import { rankVehicleInvestigation } from "@/modules/intelligence-orchestration/application/rank-vehicle-investigation";
import { planVehicleInvestigation } from "@/modules/intelligence-orchestration/application/plan-vehicle-investigation";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { HYPOTHESIS_WEIGHTS, rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";

const configured = { familyId: "no-crank", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
const reported = (id: string) => ({ id, provenance: "REPORTED" } as const);
const verified = (id: string) => ({ id, provenance: "VERIFIED_TEST" } as const);

test("window switch observations and unqualified motor tests keep the source open", () => {
  const input = { ...configured, familyId: "power-window-inoperative" };
  const context = reported("window-command-locations-behave-differently");
  const common = ["exact-window-and-circuit-layout-confirmed", "same-direction-and-operation-mode-tested",
    "window-lock-and-vehicle-operating-state-accounted-for", "applicable-window-test-used"];
  const motor = { ...verified("window-drive-fault-isolated-with-valid-inputs"),
    testConditions: [...common, "supply-and-command-verified", "window-drive-fails-isolated-test"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [context, motor] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [context.id]);
  assert.deepEqual(unresolved.withheldFindingIds, [motor.id]);
  const pending = unresolved.pendingTests?.find(test => test.findingId === motor.id);
  assert.equal(pending?.hypothesisId, "window-drive-fault");
  assert.ok(pending?.requiredConditions.includes("mechanical-travel-load-isolated"));
  assert.ok(pending?.sources.length);
  assert.deepEqual(unresolved.candidates, []);
  const isolated = { ...motor, testConditions: [...motor.testConditions, "mechanical-travel-load-isolated"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [context, isolated] }).candidates[0]?.id, "window-drive-fault");
  const bind = { ...verified("window-glass-or-regulator-bind-localized"),
    testConditions: [...common, "electrical-drive-operation-verified", "glass-guide-or-regulator-binding-isolated"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [bind] }).candidates[0]?.id, "window-mechanical-travel-fault");
  const failedCommand = { ...verified("window-command-path-fault-localized"), testConditions: [...common, "failed-input-or-command-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [failedCommand] }).candidates[0]?.id, "window-switch-or-command-path-fault");
  const feed = { ...verified("window-drive-supply-fault-localized"),
    testConditions: [...common, "applicable-circuit-load-used", "feed-ground-or-connector-fault-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [feed] }).candidates[0]?.id, "window-drive-feed-or-ground-fault");
});

test("manual transaxle coast noise needs verified localization before a source is ranked", () => {
  const input = { ...configured, familyId: "differential-noise-on-coast", transmission: "MANUAL_FRICTION_CLUTCH" } as const;
  const context = reported("rolling-noise-changes-on-throttle-lift");
  const common = ["integrated-manual-transaxle-confirmed", "same-rolling-noise-reproduced",
    "drive-coast-speed-and-load-documented", "applicable-noise-localization-used"];
  const gearbox = { ...verified("manual-transaxle-gearbox-source-confirmed"),
    testConditions: [...common, "gear-and-clutch-state-compared-at-matched-road-speed"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [context, gearbox] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [context.id]);
  assert.deepEqual(unresolved.withheldFindingIds, [gearbox.id]);
  const localized = { ...gearbox, testConditions: [...gearbox.testConditions, "gearbox-section-source-verified"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [localized] }).candidates[0]?.id, "manual-transaxle-gearbox-noise");
  assert.equal(rankDiagnosticHypotheses({ ...input, transmission: "STEPPED_TORQUE_CONVERTER", findings: [localized] }).status, "INAPPLICABLE");
  const finalDrive = { ...verified("final-drive-noise-and-defect-localized"),
    testConditions: [...common, "noise-localized-to-final-drive", "final-drive-defect-verified"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [finalDrive] }).candidates[0]?.id, "coast-noise-from-final-drive");
  const wheel = { ...verified("coast-noise-wheel-or-tire-source-confirmed"),
    testConditions: [...common, "wheel-ends-tires-and-driveline-compared", "wheel-end-or-tire-source-verified"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [wheel] }).candidates[0]?.id, "coast-noise-from-wheel-or-tire");
});

test("post-install shift timing and an incomplete leak test leave the cause open", () => {
  const input = { ...configured, familyId: "harsh-shift", transmission: "STEPPED_TORQUE_CONVERTER" } as const;
  const common = ["exact-transmission-and-affected-shift-confirmed", "applicable-service-procedure-used", "matched-harsh-shift-event-reviewed"];
  const history = reported("harsh-shift-after-transmission-install-reported");
  const leak = { ...verified("internal-clutch-apply-circuit-leak-localized"),
    testConditions: [...common, "clutch-apply-sequence-mapped-to-affected-shift"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [history, leak] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [history.id]);
  assert.deepEqual(unresolved.withheldFindingIds, [leak.id]);
  const setup = { ...verified("harsh-shift-resolved-by-documented-post-install-setup"),
    testConditions: [...common, "install-and-required-setup-documented", "setup-deficit-verified-before-correction",
      "setup-only-correction-with-matched-recheck", "harsh-shift-no-longer-present"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [history, setup] }).candidates[0]?.id, "post-install-transmission-setup-contribution");
  const setupVerified = { ...verified("harsh-shift-persists-with-applicable-setup-verified"),
    testConditions: [...common, "current-calibration-and-required-learn-confirmed", "harsh-shift-persists"] };
  const complete = { ...leak, testConditions: [...leak.testConditions, "internal-leak-localized-by-validated-procedure"] };
  const ranked = rankDiagnosticHypotheses({ ...input, findings: [history, setupVerified, complete] });
  assert.equal(ranked.candidates[0]?.id, "internal-transmission-clutch-apply-leak");
  assert.equal(ranked.candidates.find(({ id }) => id === "post-install-transmission-setup-contribution")?.assessment, "WEAKENED");
  assert.equal(ranked.candidates.find(({ id }) => id === "external-transmission-control-circuit-fault")?.assessment, "UNASSESSED");
  const external = { ...verified("transmission-external-control-circuit-fault-localized"),
    testConditions: [...common, "external-circuit-fault-localized-by-test", "affected-command-and-circuit-fault-linked"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [history, external] }).candidates[0]?.id, "external-transmission-control-circuit-fault");
});

test("a transmission warning, measured heat, and a signal fault require different evidence", () => {
  const input = { ...configured, familyId: "transmission-temperature-warning", transmission: "STEPPED_TORQUE_CONVERTER" } as const;
  const warning = reported("transmission-temperature-warning-recorded");
  const hot = { ...verified("independent-transmission-temperature-above-limit"), measurement: {
    conditions: ["exact-transmission-fluid-circuit-and-location-confirmed", "applicable-temperature-procedure-used",
      "warning-load-and-measurement-time-matched", "independent-temperature-evidence-validated"],
    readings: [{ id: "transmission-fluid-temperature-at-specified-location", unit: "K", value: 410, limit: 400, limitReference: "synthetic-heat-limit" }],
  } };
  const withoutIndependentTest = { ...hot, measurement: { ...hot.measurement, conditions: hot.measurement.conditions.slice(0, -1) } };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [warning, withoutIndependentTest] }).status, "INSUFFICIENT_EVIDENCE");
  const heat = rankDiagnosticHypotheses({ ...input, findings: [warning, hot] });
  assert.equal(heat.candidates[0]?.id, "physical-transmission-fluid-overheat");
  assert.equal(heat.candidates.find(({ id }) => id === "transmission-heat-rejection-fault")?.assessment, "UNASSESSED");
  const withinLimit = { ...verified("independent-transmission-temperature-within-limit"), measurement: {
    ...hot.measurement, readings: [{ ...hot.measurement.readings[0], value: 390 }],
  } };
  const faultySignal = { ...withinLimit, id: "transmission-temperature-indication-fault-localized",
    testConditions: ["reported-temperature-compared-in-same-event", "temperature-signal-or-circuit-fault-localized"] };
  const inRange = rankDiagnosticHypotheses({ ...input, findings: [warning, withinLimit] });
  assert.equal(inRange.candidates.find(({ id }) => id === "transmission-temperature-indication-fault")?.assessment, "UNASSESSED");
  const localized = rankDiagnosticHypotheses({ ...input, findings: [warning, withinLimit, faultySignal] });
  assert.equal(localized.candidates.find(({ id }) => id === "transmission-temperature-indication-fault")?.assessment, "SUPPORTED");
});

test("oil service timing and unclassified debris remain context while bearing and oil delivery findings stay distinct", () => {
  const input = { ...configured, familyId: "oil-starvation-noise" };
  const context = [reported("engine-knock-after-oil-service-reported"), reported("unclassified-metal-in-oil-reported")];
  const common = ["exact-engine-and-bearing-location-confirmed", "applicable-engine-noise-inspection-used", "findings-linked-to-recorded-noise"];
  const damage = { ...verified("rod-or-main-bearing-damage-localized"),
    testConditions: [...common, "rod-or-main-bearing-damage-or-clearance-verified", "recorded-noise-localized-to-bearing-area"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: context });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), context.map(({ id }) => id));
  const localized = rankDiagnosticHypotheses({ ...input, findings: [...context, damage] });
  assert.equal(localized.candidates[0]?.id, "crankshaft-bearing-damage-linked-to-noise");
  assert.equal(localized.candidates.find(({ id }) => id === "oil-delivery-fault-contributed-to-bearing-damage")?.assessment, "UNASSESSED");
  const delivery = { ...verified("oil-delivery-fault-linked-to-bearing-inspection"),
    testConditions: [...common, "oil-delivery-defect-traced-to-bearing", "bearing-evidence-consistent-with-delivery-fault"] };
  const traced = rankDiagnosticHypotheses({ ...input, findings: [...context, damage, delivery] });
  assert.equal(traced.candidates.find(({ id }) => id === "oil-delivery-fault-contributed-to-bearing-damage")?.assessment, "SUPPORTED");
});

test("drum diameter is context and shoe drag needs a localized release fault", () => {
  const input = { ...configured, familyId: "brake-grinding" };
  const common = ["rear-service-drum-brake-confirmed", "affected-corner-and-application-event-confirmed", "applicable-drum-brake-inspection-used"];
  const diameter = { ...verified("inside-drum-diameter-above-service-limit"), measurement: {
    conditions: [...common, "specified-diameter-measurement-used"],
    readings: [{ id: "drum-brake-inside-diameter", unit: "mm", value: 251, limit: 250, limitReference: "synthetic-drum-limit" }],
  } };
  const drag = { ...verified("drum-shoe-drag-source-localized"), testConditions: [...common, "drag-confirmed-after-brake-release"] };
  const unknown = rankDiagnosticHypotheses({ ...input, findings: [diameter, drag] });
  assert.equal(unknown.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unknown.contextFindings?.map(({ id }) => id), [diameter.id]);
  assert.deepEqual(unknown.withheldFindingIds, [drag.id]);
  const localized = { ...drag, testConditions: [...drag.testConditions, "shoe-release-source-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [diameter, localized] }).candidates[0]?.id, "drum-shoe-release-drag");
  const urgent = rankVehicleInvestigation({ ...input, observations: ["My rear drum brakes are grinding.", "Now it takes longer to stop."], findings: [localized] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(urgent.status, "SAFETY_FIRST");
});

test("4WD binding weighs an actual mode comparison and independently qualified tire mismatch", () => {
  const input = { ...configured, familyId: "four-wheel-drive-binding" };
  const common = ["installed-multi-axle-drive-layout-confirmed", "same-turn-binding-event-confirmed", "actual-drive-mode-and-surface-documented"];
  const locked = { ...verified("binding-limited-to-locked-mode-on-grip"), testConditions: [...common, "mechanically-locked-mode-confirmed"] };
  const withoutComparison = rankDiagnosticHypotheses({ ...input, findings: [locked, reported("binding-after-tire-change")] });
  assert.equal(withoutComparison.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(withoutComparison.withheldFindingIds, [locked.id]);
  const mode = { ...locked, testConditions: [...locked.testConditions, "binding-absent-in-permitted-mode-at-matched-conditions"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [mode] }).candidates[0]?.id, "locked-mode-on-high-grip-surface");
  const mismatch = { ...verified("tire-circumference-mismatch-linked-to-binding"),
    testConditions: ["tire-mismatch-isolated-as-contributor"],
    measurement: {
      conditions: [...common, "all-four-rolling-circumferences-measured-as-specified", "specified-cold-pressures-confirmed"],
      readings: [{ id: "max-rolling-circumference-difference", unit: "mm", value: 20, limit: 10, limitReference: "synthetic-tire-match-limit" }],
    },
  };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [mismatch] }).candidates[0]?.id, "rolling-circumference-mismatch");
});

test("a wheel noise changing in a turn stays contextual until a qualified comparison localizes it", () => {
  const input = { ...configured, familyId: "wheel-bearing-noise" };
  const turn = reported("wheel-noise-changes-with-turning");
  const common = ["same-complaint-noise-reproduced", "speed-load-and-road-conditions-accounted-for", "applicable-wheel-end-procedure-used"];
  const corner = { ...verified("wheel-bearing-noise-localized-at-corner"), testConditions: [...common, "bearing-source-confirmed"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [turn, corner] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [turn.id]);
  assert.deepEqual(unresolved.withheldFindingIds, [corner.id]);
  const localized = { ...corner, testConditions: [...corner.testConditions, "wheel-end-compared-with-other-corners-and-nearby-sources"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [turn, localized] }).candidates[0]?.id, "wheel-end-bearing-noise");
  const tire = { ...verified("noise-follows-tire-or-wheel-assembly"), testConditions: [...common,
    "controlled-compatible-wheel-or-tire-comparison", "wheel-or-tire-source-isolated"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [turn, tire] }).candidates[0]?.id, "tire-or-wheel-rolling-noise");
});

test("local lamp fault attribution requires matched loaded circuit and command evidence", () => {
  const input = { ...configured, familyId: "lighting-circuit-failure" };
  const common = ["exact-lamp-type-and-circuit-layout-confirmed", "affected-function-and-side-confirmed", "findings-match-commanded-failure"];
  const lamp = { ...verified("lamp-or-local-driver-fault-localized"), testConditions: [...common,
    "power-and-ground-meet-applicable-limits", "required-control-signal-valid", "lamp-or-local-driver-test-confirms-fault"] };
  const weak = rankDiagnosticHypotheses({ ...input, findings: [reported("single-light-function-affected"), lamp] });
  assert.equal(weak.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(weak.withheldFindingIds, [lamp.id]);
  const matched = { ...lamp, testConditions: [...lamp.testConditions, "specified-loaded-circuit-check-used"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [matched] }).candidates[0]?.id, "local-lamp-or-driver-fault");
  const wiring = { ...verified("lamp-power-or-ground-fault-localized"), testConditions: [...common,
    "specified-loaded-circuit-check-used", "feed-ground-or-connector-defect-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [wiring] }).candidates[0]?.id, "lighting-feed-ground-or-connector-fault");
  assert.equal(rankVehicleInvestigation({ ...input, observations: ["Both headlights went out while driving at night."], findings: [matched] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }).status, "SAFETY_FIRST");
});

test("cam/crank code alone cannot choose mechanical timing or a position reference fault", () => {
  const input = { ...configured, familyId: "cam-crank-correlation" };
  const code = reported("cam-crank-correlation-code-recorded");
  const common = ["exact-engine-bank-and-cam-confirmed", "applicable-synchronization-procedure-used", "finding-matches-correlation-event"];
  const reference = { ...verified("cam-crank-sensor-reference-fault-isolated"),
    testConditions: [...common, "position-reference-fault-localized"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [code, reference] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [code.id]);
  assert.deepEqual(unresolved.withheldFindingIds, [reference.id]);
  const referenceResult = { ...reference, testConditions: [...reference.testConditions, "base-mechanical-timing-within-vehicle-spec"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [referenceResult] }).candidates[0]?.id, "cam-crank-position-reference-error");
  const baseTiming = { ...verified("base-mechanical-cam-timing-outside-spec"), testConditions: [...common,
    "specified-base-timing-state-confirmed", "base-mechanical-timing-outside-vehicle-spec"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [baseTiming] }).candidates[0]?.id, "base-mechanical-timing-error");
});

test("parking brake faults require the matching release event and distinguish command from mechanical binding", () => {
  const input = { ...configured, familyId: "parking-brake-release-failure" };
  const warning = reported("parking-brake-warning-recorded");
  const conditions = ["electronic-parking-brake-architecture-confirmed", "exact-vehicle-release-procedure-used", "findings-match-reported-release-event"];
  const binding = { ...verified("parking-brake-mechanical-bind-isolated"),
    testConditions: [...conditions, "mechanical-binding-source-confirmed"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [warning, binding] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unresolved.withheldFindingIds, [binding.id]);
  const isolated = { ...binding, testConditions: [...binding.testConditions, "actuator-electrical-drive-within-vehicle-spec"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [isolated] }).candidates[0]?.id, "parking-brake-mechanical-bind");
  const inhibited = { ...verified("parking-brake-release-inhibit-confirmed"), testConditions: [...conditions,
    "release-prerequisite-failure-verified", "module-inhibit-correlated-with-unmet-input"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [inhibited] }).candidates[0]?.id, "parking-brake-release-inhibited");
  const urgent = rankVehicleInvestigation({ ...input, observations: ["The electronic parking brake won't release."], findings: [isolated] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(urgent.status, "SAFETY_FIRST");
});

test("idle fuel correction is context until a leak is independently linked to the affected signal", () => {
  const input = { ...configured, familyId: "lean-at-idle" };
  const common = ["affected-bank-and-sensor-layout-confirmed", "applicable-closed-loop-trim-procedure-used", "evidence-matches-idle-event"];
  const correction = { ...verified("idle-fuel-correction-eases-at-higher-speed"),
    testConditions: [...common, "same-bank-trim-metric-compared", "matched-temperature-and-comparison-state"] };
  const context = rankDiagnosticHypotheses({ ...input, findings: [correction] });
  assert.equal(context.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(context.contextFindings?.map(({ id }) => id), [correction.id]);
  const leak = { ...verified("upstream-exhaust-air-ingress-linked-to-lean-signal"),
    testConditions: [...common, "exhaust-leak-localized-upstream-of-affected-sensor"] };
  const partial = rankDiagnosticHypotheses({ ...input, findings: [correction, leak] });
  assert.equal(partial.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(partial.withheldFindingIds, [leak.id]);
  const linked = { ...leak, testConditions: [...leak.testConditions, "air-ingress-linked-to-lean-signal"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [correction, linked] }).candidates[0]?.id, "upstream-exhaust-leak-influences-feedback");
});

test("catalyst ranking requires a valid same-bank result and separates incompletion from failure", () => {
  const input = { ...configured, familyId: "catalyst-efficiency-code" };
  const incomplete = reported("catalyst-monitor-not-ready");
  const conditions = ["same-bank-and-catalyst-configuration-confirmed", "applicable-calibration-and-monitor-procedure-confirmed"];
  const failure = { ...verified("catalyst-fails-valid-monitor-with-inputs-verified"), testConditions: [...conditions,
    "catalyst-result-failed", "misfire-and-fuel-control-contributors-addressed", "relevant-exhaust-path-and-sensor-inputs-verified"] };
  const unknown = rankDiagnosticHypotheses({ ...input, findings: [incomplete, failure] });
  assert.equal(unknown.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unknown.contextFindings?.map(({ id }) => id), [incomplete.id]);
  assert.deepEqual(unknown.withheldFindingIds, [failure.id]);
  const valid = { ...failure, testConditions: [...failure.testConditions, "new-valid-monitor-result-recorded"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [valid] }).candidates[0]?.id, "catalyst-efficiency-fault-on-affected-bank");
  const afterInput = { ...verified("monitor-passes-after-isolated-input-fault-correction"), testConditions: [...conditions,
    "new-valid-monitor-result-recorded", "catalyst-result-passed", "input-fault-verified-and-corrected",
    "input-correction-isolated-from-catalyst-changes"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [afterInput] }).candidates[0]?.id, "engine-exhaust-or-sensor-influence");
  assert.equal(rankVehicleInvestigation({
    ...input, observations: ["P0420 and my check-engine light is flashing."], findings: [valid],
  }, { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }).status, "SAFETY_FIRST");
});

test("qualified excess pedal travel is context, and external hydraulic findings require physical localization", () => {
  const input = { ...configured, familyId: "soft-brake-pedal" };
  const travel = {
    ...verified("brake-pedal-travel-above-maximum"),
    measurement: {
      conditions: ["applicable-brake-pedal-procedure-used", "specified-pedal-force-confirmed", "assist-and-ignition-state-match-procedure"],
      readings: [{ id: "brake-pedal-travel-at-specified-force", unit: "mm", value: 65, limit: 55, limitReference: "synthetic-test-limit" }],
    },
  };
  const context = rankDiagnosticHypotheses({ ...input, findings: [travel] });
  assert.equal(context.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(context.contextFindings?.map(({ id }) => id), [travel.id]);
  const leak = {
    ...verified("external-brake-fluid-leak-traced"),
    testConditions: ["applicable-hydraulic-brake-procedure-used", "findings-match-reported-pedal-event", "escaped-fluid-identified-as-brake-fluid"],
  };
  const partial = rankDiagnosticHypotheses({ ...input, findings: [travel, leak] });
  assert.equal(partial.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(partial.withheldFindingIds, [leak.id]);
  const localized = { ...leak, testConditions: [...leak.testConditions, "inspection-traces-external-source"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [localized] }).candidates[0]?.id, "external-hydraulic-fluid-loss");
  const urgent = rankVehicleInvestigation({ ...input, observations: ["My brake pedal suddenly feels spongy."], findings: [localized] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(urgent.status, "SAFETY_FIRST");
});

test("HVAC icing requires evidence from the reproduced airflow loss with normal blower delivery", () => {
  const input = { ...configured, familyId: "weak-vent-airflow" };
  const conditions = ["applicable-hvac-airflow-procedure-used", "same-vent-mode-and-intake-position", "weak-airflow-reproduced-at-recorded-command"];
  const icing = {
    ...verified("evaporator-icing-at-airflow-drop-confirmed"),
    testConditions: [...conditions, "evaporator-ice-confirmed-during-airflow-loss"],
  };
  const incomplete = rankDiagnosticHypotheses({ ...input, findings: [icing] });
  assert.equal(incomplete.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(incomplete.withheldFindingIds, [icing.id]);
  const qualified = { ...icing, testConditions: [...icing.testConditions, "blower-delivery-within-applicable-range"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [qualified] }).candidates[0]?.id, "evaporator-icing-restricts-airflow");
  assert.equal(rankDiagnosticHypotheses({ ...input, familyId: "evaporator-icing", findings: [qualified] }).candidates[0]?.id, "evaporator-icing-restricts-airflow");
  const blower = { ...verified("blower-delivery-fault-localized"), testConditions: [...conditions,
    "actual-blower-delivery-checked", "blower-or-control-source-confirmed"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [blower] }).candidates[0]?.id, "low-blower-delivery");
});

test("oil-pressure localization requires a verified, condition-matched physical measurement", () => {
  const input = { ...configured, familyId: "low-oil-pressure-warning" };
  const conditions = ["applicable-engine-pressure-procedure-used", "specified-test-port-and-calibrated-instrument-used",
    "oil-temperature-engine-speed-and-operating-mode-matched", "reported-warning-conditions-reproduced"];
  const reading = { id: "engine-oil-pressure-at-specified-port", unit: "kPa", value: 60, limit: 80, limitReference: "synthetic-test-limit" };
  const level = reported("oil-level-correct-as-reported");
  const low = {
    ...verified("physical-oil-pressure-below-minimum"),
    measurement: { conditions, readings: [reading] },
  };
  for (const finding of [
    { ...low, provenance: "REPORTED" as const },
    { ...low, measurement: { ...low.measurement, conditions: conditions.slice(1) } },
    { ...low, measurement: { ...low.measurement, readings: [{ ...reading, limitReference: "" }] } },
  ]) {
    const result = rankDiagnosticHypotheses({ ...input, findings: [level, finding] });
    assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
    assert.deepEqual(result.withheldFindingIds, [low.id]);
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [level, low] }).candidates[0]?.id, "physical-engine-oil-pressure-loss");

  const normalMeasurement = { conditions, readings: [{ ...reading, value: reading.limit }] };
  const normal = { ...verified("physical-oil-pressure-meets-minimum"), measurement: normalMeasurement };
  const normalOnly = rankDiagnosticHypotheses({ ...input, findings: [level, normal] });
  assert.ok(normalOnly.candidates.every(({ assessment }) => assessment !== "SUPPORTED"));
  const signal = { ...verified("oil-pressure-signal-fault-isolated"), measurement: normalMeasurement,
    testConditions: ["indication-compared-with-physical-pressure-during-same-event", "pressure-indication-path-fault-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [normal, signal] }).candidates[0]?.id, "oil-pressure-indication-fault");
  assert.equal(rankVehicleInvestigation({ ...input, observations: ["The red oil light is on while driving."], findings: [signal] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }).status, "SAFETY_FIRST");
});

test("network codes leave cause unresolved until supply or segment testing verifies it", () => {
  const input = { ...configured, familyId: "multiple-module-communication-loss" };
  const codes = reported("multiple-network-codes-recorded");
  const conditions = ["affected-and-reporting-modules-mapped-to-vehicle-topology",
    "measurements-match-current-or-reproduced-event", "applicable-network-configuration-confirmed"];
  const network = { ...verified("network-segment-fault-localized"), testConditions: [...conditions, "communication-path-fault-localized"] };
  const unknown = rankDiagnosticHypotheses({ ...input, findings: [codes, network] });
  assert.equal(unknown.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unknown.contextFindings?.map(({ id }) => id), [codes.id]);
  const valid = { ...network, testConditions: [...network.testConditions, "affected-module-power-and-ground-valid-under-load"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [codes, valid] }).candidates[0]?.id, "localized-network-path-fault");
  const supply = { ...verified("shared-module-supply-fault-localized"),
    testConditions: [...conditions, "shared-feed-or-ground-verified-under-load", "affected-module-supply-fault-localized"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [codes, supply] }).candidates[0]?.id, "shared-module-power-or-ground-fault");
});

test("manual clutch slip needs a manual configuration and verified evidence excluding wheel slip", () => {
  const input = { ...configured, familyId: "clutch-slip", transmission: "MANUAL_FRICTION_CLUTCH" } as const;
  const finding = {
    ...verified("clutch-friction-capacity-loss-isolated"),
    testConditions: ["same-gear-and-pedal-released-confirmed", "recorded-engine-speed-separates-from-driven-speed",
      "applicable-clutch-inspection-used", "release-system-meets-specification", "friction-or-clamping-defect-confirmed"],
  };
  const withheld = rankDiagnosticHypotheses({ ...input, findings: [finding] });
  assert.equal(withheld.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(withheld.withheldFindingIds, [finding.id]);
  const findings = [{ ...finding, testConditions: [...finding.testConditions, "wheel-slip-excluded"] }];
  assert.equal(rankDiagnosticHypotheses({ ...input, transmission: "STEPPED_TORQUE_CONVERTER", findings }).status, "INAPPLICABLE");
  assert.equal(rankDiagnosticHypotheses({ ...input, findings }).candidates[0]?.id, "clutch-friction-or-clamping-loss");
});

test("load-sensitive vibration and road crown alone leave the mechanical source unresolved", () => {
  const drive = { ...configured, familyId: "vibration-on-acceleration" };
  const location = {
    ...verified("load-vibration-localized-to-driven-shaft-or-joint"),
    testConditions: ["same-vibration-confirmed", "vehicle-speed-gear-and-road-matched", "drive-and-coast-compared",
      "vibration-source-checked-by-applicable-procedure", "vibration-changes-with-torque"],
  };
  const unlocalized = rankDiagnosticHypotheses({ ...drive, findings: [reported("acceleration-vibration-reported"), location] });
  assert.equal(unlocalized.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unlocalized.withheldFindingIds, [location.id]);
  const localized = rankDiagnosticHypotheses({ ...drive, findings: [{
    ...location, testConditions: [...location.testConditions, "driven-shaft-or-joint-source-confirmed"],
  }] });
  assert.equal(localized.candidates[0]?.id, "load-dependent-driveline-vibration");
  const wander = rankDiagnosticHypotheses({
    ...configured, familyId: "steering-wander", findings: [reported("drift-changes-with-road-crown")],
  });
  assert.equal(wander.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(wander.contextFindings?.map(({ id }) => id), ["drift-changes-with-road-crown"]);
  const urgent = rankVehicleInvestigation({
    ...drive, observations: ["I lost steering."], findings: [location],
  }, { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(urgent.status, "SAFETY_FIRST");
});

test("automatic transmission evidence requires the correct transmission and a verified trace", () => {
  const input = { ...configured, familyId: "delayed-gear-engagement" };
  const conditionSet = ["exact-transmission-procedure-used", "symptom-and-signals-on-same-trace",
    "relevant-operating-conditions-matched", "selector-request-module-command-and-engagement-observed",
    "applicable-engagement-timing-reference-used", "command-on-time-response-exceeds-limit"];
  const response = { ...verified("engagement-response-delayed"), testConditions: conditionSet };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [response] }).status, "NEEDS_CONFIGURATION");
  assert.equal(rankDiagnosticHypotheses({ ...input, transmission: "OTHER", findings: [response] }).status, "INAPPLICABLE");

  const applicable = { ...input, transmission: "STEPPED_TORQUE_CONVERTER" } as const;
  const incomplete = { ...response, testConditions: conditionSet.slice(1) };
  const unsupported = rankDiagnosticHypotheses({ ...applicable, findings: [incomplete, { ...response, provenance: "REPORTED" }] });
  assert.equal(unsupported.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(unsupported.withheldFindingIds, [response.id]);
  const result = rankDiagnosticHypotheses({ ...applicable, findings: [response] });
  assert.equal(result.status, "RANKED");
  assert.equal(result.candidates[0]?.id, "delayed-apply-response");
});

test("cold-first flare stays contextual while a qualified downshift or clutch-state comparison changes the ranking", () => {
  const input = { ...configured, transmission: "STEPPED_TORQUE_CONVERTER" } as const;
  const common = ["exact-transmission-procedure-used", "symptom-and-signals-on-same-trace", "relevant-operating-conditions-matched"];
  const cold = rankDiagnosticHypotheses({ ...input, familyId: "shift-flare", findings: [reported("first-cold-upshift-only")] });
  assert.equal(cold.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(cold.contextFindings?.map(({ id }) => id), ["first-cold-upshift-only"]);
  const down = rankDiagnosticHypotheses({ ...input, familyId: "shift-flare", findings: [{
    ...verified("rpm-rise-follows-commanded-downshift"), testConditions: [...common, "command-input-and-output-speed-recorded",
      "applicable-shift-sequence-reference-used", "commanded-downshift-explains-rpm-rise", "ratio-transition-within-applicable-limit"],
  }] });
  assert.equal(down.candidates[0]?.id, "commanded-downshift-rpm-rise");

  const clutch = { ...input, familyId: "torque-converter-shudder" };
  const shudder = { ...verified("shudder-tracks-converter-slip-control"),
    testConditions: [...common, "stable-gear-and-comparable-speed-and-load", "clutch-state-confirmed-by-scan-data",
      "same-vibration-compared", "shudder-reproduced-during-slip-control"] };
  assert.equal(rankDiagnosticHypotheses({ ...clutch, findings: [shudder] }).status, "INSUFFICIENT_EVIDENCE");
  const supported = rankDiagnosticHypotheses({ ...clutch, findings: [{
    ...shudder, testConditions: [...shudder.testConditions, "shudder-absent-both-released-and-locked"],
  }] });
  assert.equal(supported.candidates[0]?.id, "converter-clutch-slip-control-shudder");
  const safety = rankVehicleInvestigation({ ...clutch, observations: ["The dashboard says do not drive."], findings: [] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(safety.status, "SAFETY_FIRST");
});

test("ranks stronger verified evidence and explains contradictory evidence independently", () => {
  const result = rankDiagnosticHypotheses({
    ...configured,
    findings: [reported("lights-dim-on-crank"), verified("battery-load-passes"), verified("starter-command-missing")],
  });
  assert.equal(result.status, "RANKED");
  assert.deepEqual(result.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["starter-command-missing", "SUPPORTED"],
    ["battery-supply-limited", "MIXED"],
  ]);
  const [leader, mixed] = result.candidates;
  assert.equal(leader.heuristicPoints, HYPOTHESIS_WEIGHTS.VERIFIED_TEST.supports + HYPOTHESIS_WEIGHTS.PRIMARY_REFERENCE);
  assert.deepEqual(mixed.evidence.map(({ direction, basis, weight }) => [direction, basis, weight]), [
    ["supports", "SYMPTOM", HYPOTHESIS_WEIGHTS.SYMPTOM.supports],
    ["contradicts", "VERIFIED_TEST", HYPOTHESIS_WEIGHTS.VERIFIED_TEST.contradicts],
  ]);
  assert.equal(mixed.referenceWeight, 0);
  assert.deepEqual(leader.checkIds, ["load-and-command"]);
});

test("deduplicates observations and caps reviewed history after current supporting evidence", () => {
  const findings = [
    reported("lights-dim-on-crank"), verified("lights-dim-on-crank"),
    reported("battery-load-fails"), verified("battery-load-fails"), reported("battery-load-fails"),
  ];
  const history = [
    { hypothesisId: "battery-supply-limited", reviewReference: "synthetic-reviewed-one" },
    { hypothesisId: "battery-supply-limited", reviewReference: "synthetic-reviewed-two" },
    { hypothesisId: "starter-command-missing", reviewReference: "synthetic-reviewed-three" },
  ];
  const result = rankDiagnosticHypotheses({ ...configured, findings, reviewedOutcomes: history });
  assert.equal(result.status, "RANKED");
  assert.deepEqual(result.candidates[0].evidence.map(({ basis }) => basis), ["SYMPTOM", "VERIFIED_TEST"]);
  assert.equal(result.candidates[0].reviewedOutcome?.weight, HYPOTHESIS_WEIGHTS.REVIEWED_HISTORY);
  assert.equal(result.candidates[1].reviewedOutcome, undefined);
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings: [], reviewedOutcomes: history }).status, "INSUFFICIENT_EVIDENCE");
  const onlyContradiction = rankDiagnosticHypotheses({ ...configured, findings: [verified("battery-load-passes")] });
  assert.equal(onlyContradiction.status, "RANKED");
  assert.ok(onlyContradiction.candidates.every(({ assessment }) => assessment !== "SUPPORTED"));
});

test("checks applicability, safety, and actor capabilities before ordering candidates", () => {
  const findings = [verified("starter-command-missing")];
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings, architecture: null }).status, "NEEDS_CONFIGURATION");
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings, architecture: "BATTERY_ELECTRIC" }).status, "INAPPLICABLE");
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings, requirements: "CONFLICTING" }).status, "INAPPLICABLE");
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings, familyId: "unknown-family" }).status, "UNSUPPORTED_FAMILY");
  const input = { ...configured, findings, observations: ["My brake pedal went to the floor.", "It feels a little better now."] };
  const grants = ["ASSESS_SYMPTOM"] as const;
  const consumer = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants } as const;
  assert.equal(rankVehicleInvestigation(input, consumer).status, "SAFETY_FIRST");
  assert.equal(rankVehicleInvestigation({ ...input, observations: [] }, consumer).status, "MISSING_OBSERVATION");
  assert.equal(rankVehicleInvestigation(input, { ...consumer, profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER }).status, "NOT_AUTHORIZED");
  assert.equal(rankVehicleInvestigation({ ...input, observations: ["Starter will not turn the engine."] },
    { ...consumer, profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP }).status, "RANKED");
});

test("synthetic ranking baseline checks expected ordering and abstention states", () => {
  const report = runSyntheticMechanicRanking();
  assert.equal(report.correct, report.cases);
  assert.equal(report.rankingCases, 6);
  assert.equal(report.catalogOrderCorrect, 2);
});

const charging = { ...configured, familyId: "plug-in-charging-interrupted", architecture: "BATTERY_ELECTRIC" } as const;
const originalCharge = {
  mode: "AC", equipmentKey: "unit-a", supplyKey: "supply-a", outcome: "INTERRUPTED", phase: "ENERGY_TRANSFER",
} as const;
const alternateInterruption = { ...originalCharge, equipmentKey: "unit-b", supplyKey: "supply-b" } as const;
const chargingConditions = ["same-vehicle-and-compatible-equipment-confirmed", "comparable-vehicle-charge-conditions",
  "normal-completion-or-scheduled-stop-excluded", "shared-external-cable-or-adapter-excluded"];

test("keeps charging alerts as context and withholds an outcome without comparable sessions", () => {
  const result = rankDiagnosticHypotheses({ ...charging, findings: [
    { ...reported("station-fault-reported"), testConditions: ["alert-matches-interrupted-session"] },
    { ...reported("vehicle-alert-repeats"), testConditions: ["alerts-match-interrupted-sessions"] },
    verified("alternative-station-works"),
    verified("failure-isolated-to-station"),
  ] });
  assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(result.contextFindings?.map(({ id }) => id), ["station-fault-reported", "vehicle-alert-repeats"]);
  assert.deepEqual(result.withheldFindingIds, ["alternative-station-works", "failure-isolated-to-station"]);
});

test("uses a completed alternate session for the original equipment and requires the failure window", () => {
  const finding = {
    ...reported("alternative-station-works"),
    chargingComparison: [originalCharge, { mode: "AC", equipmentKey: "unit-b", supplyKey: "supply-b", outcome: "COMPLETED" }],
  } as const;
  const incomplete = rankDiagnosticHypotheses({ ...charging, findings: [{ ...finding, testConditions: chargingConditions }] });
  assert.equal(incomplete.status, "INSUFFICIENT_EVIDENCE");
  const result = rankDiagnosticHypotheses({ ...charging, findings: [{
    ...finding, testConditions: [...chargingConditions, "alternate-passed-original-failure-window"],
  }] });
  assert.equal(result.status, "RANKED");
  assert.deepEqual(result.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["station-or-connection-fault", "SUPPORTED"], ["vehicle-side-charge-fault", "UNASSESSED"],
  ]);
});

test("requires independent equipment, power supplies, mode and phase before scoring repeated charging interruptions", () => {
  const finding = {
    ...verified("failure-repeats-across-stations"),
    testConditions: [...chargingConditions, "independent-equipment-verified-operational", "matching-interruption-pattern-confirmed"],
  };
  for (const alternate of [
    { ...alternateInterruption, mode: "DC" },
    { ...alternateInterruption, equipmentKey: " unit-a " },
    { ...alternateInterruption, supplyKey: "supply-a" },
    { ...alternateInterruption, phase: "HANDSHAKE" },
  ] as const) {
    const result = rankDiagnosticHypotheses({ ...charging, findings: [{
      ...finding, chargingComparison: [originalCharge, alternate],
    }] });
    assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
    assert.deepEqual(result.withheldFindingIds, [finding.id]);
  }
  const findings = [{ ...finding, chargingComparison: [originalCharge, alternateInterruption] } as const];
  const result = rankDiagnosticHypotheses({ ...charging, findings });
  assert.equal(result.status, "RANKED");
  assert.deepEqual(result.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["vehicle-side-charge-fault", "SUPPORTED"], ["station-or-connection-fault", "WEAKENED"],
  ]);
  assert.doesNotMatch(JSON.stringify(result), /unit-[ab]|supply-[ab]/);
  assert.equal(rankVehicleInvestigation({
    ...charging, observations: ["Charging stopped, and I can see damaged orange cables."], findings,
  }, { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }).status, "SAFETY_FIRST");
});

const acCharging = { ...charging, familyId: "ac-only-charging-failure" } as const;
const isolation = { ...charging, familyId: "high-voltage-isolation-alert" } as const;
const isolationConditions = ["exact-configuration-isolation-procedure-used", "alert-event-conditions-matched",
  "relevant-sections-evaluated-under-procedure"];

test("an isolation code provides context and localization requires qualified, matching evidence", () => {
  const code = { ...reported("isolation-alert-recorded"), testConditions: ["isolation-alert-or-module-confirmed",
    "current-or-history-status-recorded"] };
  const pack = { ...verified("pack-isolation-fault-localized"), testConditions: [...isolationConditions, "fault-localized-inside-pack"] };
  const partial = rankDiagnosticHypotheses({ ...isolation, findings: [code, {
    ...pack, testConditions: pack.testConditions.filter((condition) => condition !== "alert-event-conditions-matched"),
  }, { ...pack, provenance: "REPORTED" }] });
  assert.equal(partial.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(partial.contextFindings?.map(({ id }) => id), [code.id]);
  assert.deepEqual(partial.withheldFindingIds, [pack.id]);

  const otherBranch = { ...verified("outside-pack-isolation-fault-localized"),
    testConditions: [...isolationConditions, "fault-localized-outside-pack"] };
  for (const [finding, expected] of [[pack, "isolation-loss-within-pack"], [otherBranch, "isolation-loss-outside-pack"]] as const) {
    const result = rankDiagnosticHypotheses({ ...isolation, findings: [code, finding] });
    assert.equal(result.status, "RANKED");
    assert.equal(result.candidates[0]?.id, expected);
    assert.deepEqual(result.candidates.map(({ assessment }) => assessment), ["SUPPORTED", "WEAKENED"]);
  }
  const mixed = rankDiagnosticHypotheses({ ...isolation, findings: [code, pack, otherBranch] });
  assert.equal(mixed.status, "RANKED");
  assert.deepEqual(mixed.candidates.map(({ assessment }) => assessment), ["MIXED", "MIXED"]);
  assert.equal(rankDiagnosticHypotheses({ ...isolation, architecture: "GASOLINE", findings: [code, pack] }).status, "INAPPLICABLE");
  assert.equal(rankVehicleInvestigation({
    ...isolation, observations: ["The EV says stop the vehicle and check power supply."], findings: [code, pack],
  }, { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] }).status, "SAFETY_FIRST");
});

test("treats completed DC fast charging as context only when capability and energy delivery are established", () => {
  const observation = {
    ...reported("ac-interrupts-dc-completes"),
    chargingComparison: [originalCharge, { mode: "DC", equipmentKey: "unit-b", supplyKey: "supply-b", outcome: "COMPLETED" }],
  } as const;
  for (const missingCondition of ["dc-charging-supported-by-configuration", "dc-energy-delivery-recorded"]) {
    const partial = ["dc-charging-supported-by-configuration", "dc-energy-delivery-recorded"].filter((condition) => condition !== missingCondition);
    const result = rankDiagnosticHypotheses({ ...acCharging, architecture: "PLUG_IN_HYBRID", findings: [{
      ...observation, testConditions: [...chargingConditions, ...partial],
    }] });
    assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
    assert.deepEqual(result.withheldFindingIds, [observation.id]);
  }
  const result = rankDiagnosticHypotheses({ ...acCharging, findings: [{
    ...observation, testConditions: [...chargingConditions, "dc-charging-supported-by-configuration", "dc-energy-delivery-recorded"],
  }] });
  assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(result.contextFindings?.map(({ id }) => id), [observation.id]);
  assert.deepEqual(result.candidates, []);
});

test("ranks qualified AC recurrence and an isolated AC equipment fault on their own evidence", () => {
  const recurrence = {
    ...verified("failure-repeats-across-stations"),
    testConditions: [...chargingConditions, "independent-equipment-verified-operational", "matching-interruption-pattern-confirmed"],
  };
  const dcResult = rankDiagnosticHypotheses({ ...acCharging, findings: [{
    ...recurrence, chargingComparison: [{ ...originalCharge, mode: "DC" }, { ...alternateInterruption, mode: "DC" }],
  }] });
  assert.equal(dcResult.status, "INSUFFICIENT_EVIDENCE");
  assert.deepEqual(dcResult.withheldFindingIds, [recurrence.id]);
  const acResult = rankDiagnosticHypotheses({ ...acCharging, findings: [{
    ...recurrence, chargingComparison: [originalCharge, alternateInterruption],
  }] });
  assert.equal(acResult.status, "RANKED");
  assert.deepEqual(acResult.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["vehicle-ac-path", "SUPPORTED"], ["original-ac-equipment-or-supply", "WEAKENED"],
  ]);
  const isolatedResult = rankDiagnosticHypotheses({ ...acCharging, findings: [{
    ...verified("ac-external-fault-isolated"), testConditions: ["station-operator-isolated-fault", "station-fault-matches-session",
      "affected-session-ac-mode-confirmed"],
  }] });
  assert.equal(isolatedResult.status, "RANKED");
  assert.deepEqual(isolatedResult.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["original-ac-equipment-or-supply", "SUPPORTED"], ["vehicle-ac-path", "WEAKENED"],
  ]);
});

test("slow-crank ranking uses only applicable readings that agree with the finding", () => {
  const input = { ...configured, familyId: "slow-crank" };
  const conditions = ["slow-crank-reproduced", "both-drops-from-same-attempt", "manufacturer-test-points-used"];
  const positive = { id: "positive-circuit-drop", unit: "V", value: 0.6, limit: 0.5, limitReference: "fixture-positive" };
  const ground = { id: "ground-circuit-drop", unit: "V", value: 0.2, limit: 0.2, limitReference: "fixture-ground" };
  const high = { ...verified("starter-drop-high"), measurement: { readings: [positive, ground], conditions } };
  const mislabeled = { ...high, id: "starter-drop-normal" };
  const bare = rankDiagnosticHypotheses({ ...input, findings: [verified("starter-drop-high")] });
  assert.equal(bare.status, "INSUFFICIENT_EVIDENCE");
  if (bare.status === "INSUFFICIENT_EVIDENCE") assert.deepEqual(bare.withheldFindingIds, ["starter-drop-high"]);

  const ranked = rankDiagnosticHypotheses({ ...input, findings: [high, mislabeled] });
  assert.equal(ranked.status, "RANKED");
  if (ranked.status === "RANKED") {
    assert.deepEqual(ranked.withheldFindingIds, ["starter-drop-normal"]);
    assert.equal(ranked.candidates[0].id, "starter-cable-resistance");
    assert.equal(ranked.candidates[0].assessment, "SUPPORTED");
  }

  const atLimit = { ...mislabeled, measurement: { readings: [{ ...positive, value: positive.limit }, ground], conditions } };
  const normal = rankDiagnosticHypotheses({ ...input, findings: [atLimit] });
  assert.equal(normal.candidates.find(({ id }) => id === "starter-cable-resistance")?.assessment, "WEAKENED");

  const context = { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
  const caseInput = { ...input, observations: ["My engine cranks slowly."], findings: [atLimit] };
  const completed = [{ checkId: "measure-loaded-start", findingId: atLimit.id }];
  assert.equal(planVehicleInvestigation(caseInput, context, completed).nextCheck?.id, "verify-battery-under-load");
  assert.equal(planVehicleInvestigation({ ...caseInput, findings: [{ ...atLimit, provenance: "REPORTED" }] }, context, completed).nextCheck?.id, "measure-loaded-start");
  assert.equal(planVehicleInvestigation({ ...caseInput, findings: [atLimit, high] }, context, completed).nextCheck?.id, "measure-loaded-start");
  assert.equal(planVehicleInvestigation({ ...caseInput, observations: ["Smoke coming from the battery."] }, context, completed).nextCheck, undefined);
  assert.equal(planVehicleInvestigation({ ...caseInput, requirements: "UNKNOWN" }, context, completed).nextCheck, undefined);
  assert.equal(planVehicleInvestigation(caseInput, { ...context, grants: [] }, completed).nextCheck, undefined);

  const failedBattery = { ...verified("battery-load-fails"), measurement: {
    conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
    readings: [{ id: "loaded-battery-terminal-voltage", unit: "V", value: 8, limit: 9, limitReference: "fixture-battery" }],
  } };
  assert.equal(planVehicleInvestigation({ ...caseInput, findings: [failedBattery] }, context).nextCheck?.id, "verify-battery-under-load");

  for (const measurement of [
    { ...high.measurement, conditions: conditions.slice(1) },
    { ...high.measurement, readings: [positive] },
    { ...high.measurement, readings: [positive, { ...ground, unit: "A" }] },
    { ...high.measurement, readings: [positive, { ...ground, limitReference: "" }] },
  ]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [{ ...high, measurement }] }).status, "INSUFFICIENT_EVIDENCE");
  }
});

test("parked draw must satisfy the shutdown wait, and weakening it requires the observation window", () => {
  const input = { ...configured, familyId: "overnight-battery-discharge" };
  const conditions = ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"];
  const wait = { id: "shutdown-wait-duration", unit: "s", value: 100, limit: 100, limitReference: "fixture-wait" };
  const current = { id: "post-wait-battery-discharge-current", unit: "mA", value: 80, limit: 50, limitReference: "fixture-current" };
  const high = { ...verified("sleep-current-high"), measurement: { conditions, readings: [current, wait] } };
  const premature = { ...high, measurement: { conditions, readings: [current, { ...wait, value: 99 }] } };
  const highResult = rankDiagnosticHypotheses({ ...input, findings: [high] });
  assert.equal(highResult.candidates[0]?.id, "parked-current-high");
  const earlyResult = rankDiagnosticHypotheses({ ...input, findings: [premature] });
  assert.equal(earlyResult.status, "INSUFFICIENT_EVIDENCE");
  if (earlyResult.status === "INSUFFICIENT_EVIDENCE") assert.deepEqual(earlyResult.withheldFindingIds, ["sleep-current-high"]);
  const normal = { ...verified("sleep-current-normal"), measurement: { conditions, readings: [{ ...current, value: 50 }, wait] } };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [normal] }).status, "INSUFFICIENT_EVIDENCE");
  const window = { id: "post-wait-observation-duration", unit: "s", value: 300, limit: 300, limitReference: "fixture-window" };
  const complete = { ...normal, measurement: { conditions, readings: [...normal.measurement.readings, window] } };
  const result = rankDiagnosticHypotheses({ ...input, findings: [complete] });
  assert.equal(result.candidates.find(({ id }) => id === "parked-current-high")?.assessment, "WEAKENED");
});

test("battery and charging measurements score independently of parked current", () => {
  const input = { ...configured, familyId: "overnight-battery-discharge" };
  const batteryPass = {
    ...verified("battery-load-passes"),
    measurement: {
      conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
      readings: [{ id: "loaded-battery-terminal-voltage", unit: "V", value: 11, limit: 10, limitReference: "fixture-battery" }],
    },
  };
  const chargeLow = {
    ...verified("charge-voltage-below-minimum"),
    measurement: {
      conditions: ["battery-condition-checked", "manufacturer-voltage-test-applies", "specified-charge-mode-and-load-used"],
      readings: [{ id: "battery-side-charging-voltage", unit: "V", value: 12, limit: 13, limitReference: "fixture-charging" }],
    },
  };
  const result = rankDiagnosticHypotheses({ ...input, findings: [batteryPass, chargeLow] });
  assert.deepEqual(result.candidates.map(({ id, assessment }) => [id, assessment]), [
    ["charging-output-low", "SUPPORTED"], ["parked-current-high", "UNASSESSED"], ["battery-capacity-low", "WEAKENED"],
  ]);
  const old = rankDiagnosticHypotheses({ ...input, findings: [verified("battery-and-charge-pass"), verified("battery-or-charge-fails")] });
  assert.equal(old.status, "INSUFFICIENT_EVIDENCE");
});

test("a matched cold-start component comparison identifies which cylinder the misfire followed", () => {
  const input = { ...configured, familyId: "cold-start-cylinder-misfire" };
  const conditions = ["one-compatible-ignition-component-moved", "destination-cylinder-unaffected-at-baseline",
    "temperature-matches-failure-window", "cold-misfire-reproduced"];
  const comparison = { originalCylinder: 2, destinationCylinder: 4, observedCylinders: [4], conditions };
  const followed = { ...verified("cold-misfire-follows-component"), componentComparison: comparison };
  const result = rankDiagnosticHypotheses({ ...input, findings: [followed] });
  assert.equal(result.candidates[0]?.id, "spark-delivery-fault");
  assert.equal(result.candidates[0]?.assessment, "SUPPORTED");
  const remained = { ...verified("cold-misfire-remains-after-component-move"),
    componentComparison: { ...comparison, observedCylinders: [2] } };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [remained] }).candidates.find(({ id }) => id === "spark-delivery-fault")?.assessment, "WEAKENED");
  for (const invalid of [
    { ...comparison, conditions: conditions.filter((condition) => condition !== "temperature-matches-failure-window") },
    { ...comparison, observedCylinders: [2] },
    { ...comparison, observedCylinders: [2, 4] },
    { ...comparison, observedCylinders: [] },
    { ...comparison, destinationCylinder: 2, observedCylinders: [2] },
  ]) {
    const rejected = rankDiagnosticHypotheses({ ...input, findings: [{ ...followed, componentComparison: invalid }] });
    assert.equal(rejected.status, "INSUFFICIENT_EVIDENCE");
    if (rejected.status === "INSUFFICIENT_EVIDENCE") assert.deepEqual(rejected.withheldFindingIds, [followed.id]);
  }
});

test("cold compression and leakage use distinct limits and reject unmatched conditions", () => {
  const input = { ...configured, familyId: "cold-start-cylinder-misfire" };
  const conditions = ["affected-cylinder-confirmed", "temperature-matches-failure-window"];
  const pressure = { ...verified("cold-compression-meets-minimum"),
    measurement: { conditions: [...conditions, "specified-cranking-conditions-used"],
      readings: [{ id: "cold-cylinder-compression-pressure", unit: "kPa", value: 300, limit: 300, limitReference: "synthetic-pressure" }] } };
  const leakage = { ...verified("cold-leakage-above-maximum"),
    measurement: { conditions: [...conditions, "compression-stroke-position-confirmed", "specified-leakage-tester-setup-used"],
      readings: [{ id: "cold-cylinder-leakage", unit: "%", value: 25, limit: 20, limitReference: "synthetic-leakage" }] } };
  const warm = { ...leakage, measurement: { ...leakage.measurement, conditions: leakage.measurement.conditions.slice(2) } };
  const impossible = { ...leakage, measurement: { ...leakage.measurement, readings: [{ ...leakage.measurement.readings[0], value: 150 }] } };
  for (const finding of [warm, impossible, { ...leakage, measurement: pressure.measurement }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [finding] }).status, "INSUFFICIENT_EVIDENCE");
  }
  const result = rankDiagnosticHypotheses({ ...input, findings: [pressure, leakage] });
  assert.equal(result.candidates.find(({ id }) => id === "cylinder-sealing-loss")?.assessment, "MIXED");
});

test("a cold injector comparison cannot score the same movement as an ignition finding", () => {
  const input = { ...configured, familyId: "cold-start-cylinder-misfire" };
  const componentComparison = {
    conditions: ["one-compatible-fuel-injector-moved", "destination-cylinder-unaffected-at-baseline",
      "temperature-matches-failure-window", "cold-misfire-reproduced"],
    originalCylinder: 1, destinationCylinder: 3, observedCylinders: [3],
  };
  const result = rankDiagnosticHypotheses({ ...input, findings: [
    { ...verified("cold-misfire-follows-injector"), componentComparison },
    { ...verified("cold-misfire-follows-component"), componentComparison },
  ] });
  assert.equal(result.candidates[0]?.id, "fuel-injector-associated-misfire");
  if (result.status === "RANKED") assert.deepEqual(result.withheldFindingIds, ["cold-misfire-follows-component"]);
});

test("an injector pressure-drop deficit requires a valid reference group and treats its action threshold as inclusive", () => {
  const input = { ...configured, familyId: "cold-start-cylinder-misfire" };
  const conditions = ["affected-cylinder-confirmed", "temperature-matches-failure-window", "approved-injector-balance-procedure-used",
    "specified-rail-pressure-and-actuation-matched", "reference-injector-group-confirmed", "no-unresolved-shared-rail-fault"];
  const reading = { id: "cold-injector-pressure-drop-deficit", unit: "%", value: 12, limit: 12, limitReference: "synthetic-fixture" };
  const reached = { ...verified("cold-injector-deficit-reaches-threshold"), measurement: { conditions, readings: [reading] } };
  const normal = { ...verified("cold-injector-deficit-below-threshold"), measurement: { conditions, readings: [{ ...reading, value: 11 }] } };
  const injector = { ...verified("cold-misfire-follows-injector"), componentComparison: {
    conditions: ["one-compatible-fuel-injector-moved", "destination-cylinder-unaffected-at-baseline", "temperature-matches-failure-window", "cold-misfire-reproduced"],
    originalCylinder: 2, destinationCylinder: 4, observedCylinders: [4],
  } };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [reached] }).candidates[0]?.id, "cylinder-fuel-delivery-low");
  const separate = rankDiagnosticHypotheses({ ...input, findings: [injector, normal] });
  assert.equal(separate.candidates.find(({ id }) => id === "fuel-injector-associated-misfire")?.assessment, "SUPPORTED");
  assert.equal(separate.candidates.find(({ id }) => id === "cylinder-fuel-delivery-low")?.assessment, "WEAKENED");

  for (const finding of [
    { ...reached, id: normal.id },
    { ...reached, measurement: { conditions: conditions.filter((item) => item !== "reference-injector-group-confirmed"), readings: [reading] } },
    { ...reached, measurement: { conditions: conditions.filter((item) => item !== "no-unresolved-shared-rail-fault"), readings: [reading] } },
    { ...reached, measurement: { conditions, readings: [{ ...reading, unit: "kPa" }] } },
  ]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [finding] }).status, "INSUFFICIENT_EVIDENCE");
  }
});

test("coolant pressure loss is recorded without scoring a leak path", () => {
  const input = { ...configured, familyId: "repeated-low-coolant" };
  const conditions = ["affected-coolant-circuit-confirmed", "specified-test-temperature-confirmed",
    "specified-pressure-stabilized", "test-equipment-leak-excluded"];
  const drop = { id: "stabilized-coolant-pressure-drop", unit: "kPa", value: 20, limit: 10, limitReference: "synthetic-pressure" };
  const hold = { id: "stabilized-coolant-hold-duration", unit: "s", value: 60, limit: 60, limitReference: "synthetic-duration" };
  const pressure = { ...verified("coolant-pressure-drop-above-limit"), measurement: { conditions, readings: [drop, hold] } };
  const result = rankDiagnosticHypotheses({ ...input, findings: [pressure] });
  assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
  if (result.status === "INSUFFICIENT_EVIDENCE") {
    assert.deepEqual(result.candidates, []);
    assert.deepEqual(result.contextFindings?.map(({ id }) => id), [pressure.id]);
  }
  for (const measurement of [
    { ...pressure.measurement, readings: [drop, { ...hold, value: 59 }] },
    { ...pressure.measurement, conditions: conditions.slice(0, 3) },
    { ...pressure.measurement, readings: [{ ...drop, value: drop.limit }, hold] },
  ]) {
    const invalid = rankDiagnosticHypotheses({ ...input, findings: [{ ...pressure, measurement }] });
    assert.equal(invalid.status, "INSUFFICIENT_EVIDENCE");
    if (invalid.status === "INSUFFICIENT_EVIDENCE") {
      assert.equal(invalid.contextFindings, undefined);
      assert.deepEqual(invalid.withheldFindingIds, [pressure.id]);
    }
  }
});

test("external and internal coolant paths require separate traced findings", () => {
  const input = { ...configured, familyId: "repeated-low-coolant" };
  const circuit = "affected-coolant-circuit-confirmed";
  const coolingClear = { ...verified("external-leak-test-clear"),
    testConditions: [circuit, "representative-leak-conditions-confirmed", "external-paths-inspected"] };
  const externalNotFound = rankDiagnosticHypotheses({ ...input, findings: [coolingClear, verified("coolant-crossover-confirmed")] });
  assert.equal(externalNotFound.candidates.find(({ id }) => id === "coolant-internal-loss")?.assessment, "UNASSESSED");
  if (externalNotFound.status === "RANKED") assert.deepEqual(externalNotFound.withheldFindingIds, ["coolant-crossover-confirmed"]);

  const both = rankDiagnosticHypotheses({ ...input, findings: [
    { ...verified("external-leak-observed"), testConditions: [circuit, "external-coolant-path-traced"] },
    { ...verified("coolant-crossover-confirmed"), testConditions: [circuit, "fluid-identified-as-coolant", "internal-crossover-path-traced"] },
  ] });
  assert.equal(both.candidates.filter(({ assessment }) => assessment === "SUPPORTED").length, 2);
  assert.equal(rankDiagnosticHypotheses({ ...input, safety: "IMMEDIATE", findings: [coolingClear] }).status, "SAFETY_FIRST");
});

test("brake disc runout and coasting vibration add context without scoring thickness variation", () => {
  const input = { ...configured, familyId: "brake-pedal-pulsation" };
  const runout = {
    ...verified("installed-disc-runout-above-maximum"),
    measurement: {
      conditions: ["brake-corner-confirmed", "approved-installed-runout-method-used", "disc-mounting-and-fixation-confirmed"],
      readings: [{ id: "installed-disc-lateral-runout", unit: "mm", value: 0.2, limit: 0.1, limitReference: "synthetic-runout" }],
    },
  };
  const coast = { ...reported("vibration-while-coasting"),
    testConditions: ["same-vibration-and-speed-range-confirmed", "service-brakes-released"] };
  const wrongReading = { ...runout, id: "disc-thickness-variation-above-maximum" };
  const result = rankDiagnosticHypotheses({ ...input, findings: [runout, coast, wrongReading] });
  assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
  if (result.status === "INSUFFICIENT_EVIDENCE") {
    assert.deepEqual(result.contextFindings?.map(({ id }) => id), [runout.id, coast.id]);
    assert.deepEqual(result.withheldFindingIds, [wrongReading.id]);
  }

  const thickness = { ...verified("disc-thickness-variation-above-maximum"), measurement: {
    conditions: ["friction-disc-braking-confirmed-during-symptom", "brake-corner-confirmed", "approved-disc-thickness-method-used"],
    readings: [{ id: "disc-thickness-variation", unit: "mm", value: 0.2, limit: 0.1, limitReference: "synthetic-thickness" }],
  } };
  const ranked = rankDiagnosticHypotheses({ ...input, findings: [thickness, runout, coast] });
  assert.equal(ranked.candidates[0]?.id, "rotor-variation");
  assert.equal(ranked.candidates[0]?.assessment, "SUPPORTED");
});

test("qualifying ABS evidence requires synchronized data and excludes genuine wheel slip", () => {
  const input = { ...configured, familyId: "brake-pedal-pulsation" };
  const recorded = ["pulsation-reproduced", "abs-modulation-and-wheel-speed-trace-recorded"];
  const finding = { ...verified("abs-modulation-with-implausible-wheel-speed"),
    testConditions: [...recorded, "modulation-coincides-with-pulsation", "implausible-wheel-speed-confirmed", "genuine-wheel-slip-excluded"] };
  const result = rankDiagnosticHypotheses({ ...input, findings: [finding] });
  assert.equal(result.candidates[0]?.id, "unwanted-abs-modulation");
  for (const testConditions of [finding.testConditions.slice(0, -1), [recorded[0]]]) {
    const rejected = rankDiagnosticHypotheses({ ...input, findings: [{ ...finding, testConditions }] });
    assert.equal(rejected.status, "INSUFFICIENT_EVIDENCE");
    if (rejected.status === "INSUFFICIENT_EVIDENCE") assert.deepEqual(rejected.withheldFindingIds, [finding.id]);
  }
  const noModulation = { ...verified("pulsation-without-abs-modulation"), testConditions: [...recorded, "no-abs-modulation-during-pulsation"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [noModulation] }).candidates
    .find(({ id }) => id === "unwanted-abs-modulation")?.assessment, "WEAKENED");
  const emergency = rankVehicleInvestigation({ ...input, observations: ["My brakes barely work and the pedal goes to the floor."], findings: [finding] },
    { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  assert.equal(emergency.status, "SAFETY_FIRST");
});

test("a matched HVAC split reports context, and physical door response is required for fault evidence", () => {
  const input = { ...configured, familyId: "unequal-vent-temperature" };
  const split = { ...reported("matched-vent-split-persists"),
    testConditions: ["corresponding-front-outlets-confirmed", "matched-zone-and-blower-settings", "same-test-run"] };
  const unresolved = rankDiagnosticHypotheses({ ...input, findings: [split, verified("zone-command-test-fails")] });
  assert.equal(unresolved.status, "INSUFFICIENT_EVIDENCE");
  if (unresolved.status === "INSUFFICIENT_EVIDENCE") {
    assert.deepEqual(unresolved.contextFindings?.map(({ id }) => id), [split.id]);
    assert.deepEqual(unresolved.withheldFindingIds, ["zone-command-test-fails"]);
  }
  const conditions = ["physical-temperature-door-response-observed", "matched-vent-temperature-split-reproduced",
    "applicable-zone-command-test-completed"];
  const fault = { ...verified("zone-command-test-fails"), testConditions: [...conditions, "temperature-door-command-mismatch-confirmed"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [split, fault] }).candidates[0]?.id, "zone-temperature-control-fault");
  const normal = { ...verified("zone-command-test-passes"), testConditions: [...conditions, "temperature-door-travel-matches-command"] };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [split, normal] }).candidates
    .find(({ id }) => id === "zone-temperature-control-fault")?.assessment, "WEAKENED");
});

test("shared cooling underperformance requires both comparable outlets above their reviewed limits", () => {
  const input = { ...configured, familyId: "unequal-vent-temperature" };
  const conditions = ["corresponding-front-outlets-confirmed", "matched-zone-and-blower-settings", "same-test-run",
    "approved-two-outlet-cooling-test-used", "ambient-conditions-match-limits", "cooling-stabilized-with-adequate-airflow",
    "both-zones-confirmed-in-commanded-cooling-position"];
  const left = { id: "left-front-cooling-outlet-temperature", unit: "K", value: 293, limit: 293, limitReference: "synthetic-left" };
  const right = { id: "right-front-cooling-outlet-temperature", unit: "K", value: 300, limit: 294, limitReference: "synthetic-right" };
  const base = verified("both-cooling-outlets-above-maximum");
  const result = rankDiagnosticHypotheses({ ...input, findings: [{ ...base, measurement: {
    conditions, readings: [{ ...left, value: 294 }, right],
  } }] });
  assert.equal(result.candidates[0]?.id, "shared-cabin-cooling-underperformance");
  for (const measurement of [
    { conditions, readings: [left, right] },
    { conditions, readings: [right] },
    { conditions: conditions.slice(0, -1), readings: [{ ...left, value: 294 }, right] },
  ]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [{ ...base, measurement }] }).status, "INSUFFICIENT_EVIDENCE");
  }
});
