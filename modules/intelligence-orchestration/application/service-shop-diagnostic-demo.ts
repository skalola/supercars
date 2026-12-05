import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { planVehicleInvestigation } from "./plan-vehicle-investigation";

export const SERVICE_SHOP_DIAGNOSTIC_CASES = [
  { id: "reported", label: "Symptom only", detail: "The driver reports slow cranking. There are no documented test results yet." },
  { id: "partial", label: "Partial result", detail: "The fixture includes a positive-side reading. The ground-side reading is missing." },
  { id: "verified", label: "Qualified result", detail: "Both circuit drops met the fixture’s limits during the same slow-crank attempt. The battery’s performance under load remains open." },
] as const;

const starterDrop = {
  id: "starter-drop-normal", provenance: "VERIFIED_TEST",
  measurement: {
    conditions: ["slow-crank-reproduced", "both-drops-from-same-attempt", "manufacturer-test-points-used"],
    readings: [
      { id: "positive-circuit-drop", unit: "V", value: 0.4, limit: 0.5, limitReference: "FIXTURE-STARTER-POSITIVE" },
      { id: "ground-circuit-drop", unit: "V", value: 0.1, limit: 0.2, limitReference: "FIXTURE-STARTER-GROUND" },
    ],
  },
} as const;

export function evaluateServiceShopDiagnosticDemo(scenarioId: unknown) {
  const scenario = SERVICE_SHOP_DIAGNOSTIC_CASES.find(({ id }) => id === scenarioId) ?? SERVICE_SHOP_DIAGNOSTIC_CASES[0];
  const findings = scenario.id === "reported" ? [] : [scenario.id === "verified" ? starterDrop : {
    ...starterDrop, measurement: { ...starterDrop.measurement, readings: starterDrop.measurement.readings.slice(0, 1) },
  }];
  const plan = planVehicleInvestigation({
    familyId: "slow-crank", observations: ["My engine cranks slowly."], architecture: "GASOLINE", requirements: "CONFIRMED", findings,
  }, { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] },
  [{ checkId: "measure-loaded-start", findingId: starterDrop.id }]);
  return { scenario, ...plan };
}
