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
