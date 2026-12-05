import { rankVehicleInvestigation } from "@/modules/intelligence-orchestration/application/rank-vehicle-investigation";
import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { getMechanic100Family } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { HYPOTHESIS_RANKING_VERSION } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";

type Case = Parameters<typeof rankVehicleInvestigation>[0] & {
  id: string;
  expectedStatus: ReturnType<typeof rankVehicleInvestigation>["status"];
  expectedLeader?: string;
};
const gas = { architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
const verified = (id: string) => ({ id, provenance: "VERIFIED_TEST" } as const);
const reported = (id: string) => ({ id, provenance: "REPORTED" } as const);

const cases: readonly Case[] = [
  { ...gas, id: "crank-command-missing", familyId: "no-crank", observations: ["The starter never spins."],
    findings: [verified("battery-load-passes"), verified("starter-command-missing")], expectedStatus: "RANKED", expectedLeader: "starter-command-missing" },
  { ...gas, id: "slow-crank-battery-test", familyId: "slow-crank", observations: ["The car cranks slowly when cold."],
    findings: [reported("starter-drop-high"), {
      ...verified("battery-load-fails"),
      measurement: {
        conditions: ["battery-charge-prepared", "battery-temperature-accounted-for", "specified-load-and-duration-used"],
        readings: [{ id: "loaded-battery-terminal-voltage", unit: "V", value: 8, limit: 9, limitReference: "synthetic-fixture-limit" }],
      },
    }], expectedStatus: "RANKED", expectedLeader: "battery-output-low" },
  { ...gas, id: "parked-load", familyId: "overnight-battery-discharge", observations: ["The battery is flat every morning."],
    findings: [{
      ...verified("sleep-current-high"),
      measurement: {
        conditions: ["vehicle-parked-in-specified-state", "no-test-induced-wakeups", "specified-current-metric-used"],
        readings: [
          { id: "post-wait-battery-discharge-current", unit: "mA", value: 120, limit: 50, limitReference: "synthetic-current-limit" },
          { id: "shutdown-wait-duration", unit: "s", value: 2100, limit: 1800, limitReference: "synthetic-wait-limit" },
        ],
      },
    }], expectedStatus: "RANKED", expectedLeader: "parked-current-high" },
  { ...gas, id: "cylinder-sealing", familyId: "cold-start-cylinder-misfire", observations: ["The engine runs roughly on a cold start."],
    findings: [{
      ...verified("cold-misfire-remains-after-component-move"),
      componentComparison: {
        conditions: ["one-compatible-ignition-component-moved", "destination-cylinder-unaffected-at-baseline",
          "temperature-matches-failure-window", "cold-misfire-reproduced"],
        originalCylinder: 2, destinationCylinder: 4, observedCylinders: [2],
      },
    }, {
      ...verified("cold-leakage-above-maximum"),
      measurement: {
        conditions: ["affected-cylinder-confirmed", "temperature-matches-failure-window",
          "compression-stroke-position-confirmed", "specified-leakage-tester-setup-used"],
        readings: [{ id: "cold-cylinder-leakage", unit: "%", value: 30, limit: 20, limitReference: "synthetic-fixture-limit" }],
      },
    }], expectedStatus: "RANKED", expectedLeader: "cylinder-sealing-loss" },
  { ...gas, id: "coolant-crossover", familyId: "repeated-low-coolant", observations: ["The coolant drops again every week."],
    findings: [
      { ...verified("external-leak-test-clear"), testConditions: ["affected-coolant-circuit-confirmed",
        "representative-leak-conditions-confirmed", "external-paths-inspected"] },
      { ...verified("coolant-crossover-confirmed"), testConditions: ["affected-coolant-circuit-confirmed",
        "fluid-identified-as-coolant", "internal-crossover-path-traced"] },
    ],
    expectedStatus: "RANKED", expectedLeader: "coolant-internal-loss" },
  { architecture: "BATTERY_ELECTRIC", requirements: "CONFIRMED", id: "station-only", familyId: "plug-in-charging-interrupted",
    observations: ["It quits charging at one station."], findings: [{
      ...reported("alternative-station-works"),
      testConditions: ["same-vehicle-and-compatible-equipment-confirmed", "comparable-vehicle-charge-conditions",
        "normal-completion-or-scheduled-stop-excluded", "shared-external-cable-or-adapter-excluded", "alternate-passed-original-failure-window"],
      chargingComparison: [
        { mode: "AC", equipmentKey: "unit-a", supplyKey: "supply-a", outcome: "INTERRUPTED", phase: "ENERGY_TRANSFER" },
        { mode: "AC", equipmentKey: "unit-b", supplyKey: "supply-b", outcome: "COMPLETED" },
      ],
    }],
    expectedStatus: "RANKED", expectedLeader: "station-or-connection-fault" },
  { ...gas, id: "braking-escalation", familyId: "brake-pedal-pulsation", observations: ["My brake pedal went to the floor."],
    findings: [verified("disc-thickness-variation-above-maximum")], expectedStatus: "SAFETY_FIRST" },
  { ...gas, id: "unidentified-starter", familyId: "slow-crank", requirements: "UNKNOWN", observations: ["The car turns over slowly."],
    findings: [verified("battery-load-fails")], expectedStatus: "NEEDS_CONFIGURATION" },
  { ...gas, id: "incompatible-powertrain", familyId: "cold-start-cylinder-misfire", architecture: "BATTERY_ELECTRIC",
    observations: ["I feel shaking first thing in the morning."], findings: [verified("cold-leakage-above-maximum")], expectedStatus: "INAPPLICABLE" },
  { ...gas, id: "no-vent-evidence", familyId: "unequal-vent-temperature", observations: ["The vents are behaving oddly."],
    findings: [reported("unknown-reading")], expectedStatus: "INSUFFICIENT_EVIDENCE" },
];

export function runSyntheticMechanicRanking() {
  const context = { profile: MECHANIC_GENERAL_PROFILES.CONSUMER, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] } as const;
  const results = cases.map(({ id, expectedStatus, expectedLeader, ...input }) => {
    const result = rankVehicleInvestigation(input, context);
    const entry = getMechanic100Family(input.familyId);
    const catalogFirst = entry?.status === "SOURCE_BACKED" ? entry.family.hypotheses[0]?.id : undefined;
    const leader = result.status === "RANKED" && result.candidates[0]?.assessment === "SUPPORTED"
      ? result.candidates[0].id : undefined;
    return {
      id, expectedStatus, actualStatus: result.status, expectedLeader, leader,
      correct: result.status === expectedStatus && leader === expectedLeader,
      catalogOrderCorrect: expectedLeader ? catalogFirst === expectedLeader : undefined,
    };
  });
  return {
    mode: "SYNTHETIC" as const, rankingVersion: HYPOTHESIS_RANKING_VERSION,
    cases: results.length,
    correct: results.filter(({ correct }) => correct).length,
    rankingCases: results.filter(({ expectedLeader }) => expectedLeader).length,
    catalogOrderCorrect: results.filter(({ catalogOrderCorrect }) => catalogOrderCorrect).length,
    results,
  };
}
