import assert from "node:assert/strict";
import test from "node:test";
import { runSyntheticMechanicRanking } from "@/modules/benchmarking/domain/mechanic-ranking-fixtures";
import { rankVehicleInvestigation } from "@/modules/intelligence-orchestration/application/rank-vehicle-investigation";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { HYPOTHESIS_WEIGHTS, rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";

const configured = { familyId: "no-crank", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
const reported = (id: string) => ({ id, provenance: "REPORTED" } as const);
const verified = (id: string) => ({ id, provenance: "VERIFIED_TEST" } as const);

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
  assert.equal(rankDiagnosticHypotheses({ ...configured, findings, familyId: "evaporator-icing" }).status, "UNSUPPORTED_FAMILY");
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
