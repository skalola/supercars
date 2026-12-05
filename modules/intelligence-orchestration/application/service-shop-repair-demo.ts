import { MECHANIC_GENERAL_PROFILES } from "@/modules/mechanic-intelligence/domain/assistant-profiles";
import { repairOperations } from "@/modules/mechanic-intelligence/domain/repair-operations";
import { evaluateRepairParts } from "./evaluate-repair-parts";
import { rankVehicleInvestigation } from "./rank-vehicle-investigation";

export const SERVICE_SHOP_REPAIR_CASES = [
  { id: "reported", label: "Code only" },
  { id: "confirmed", label: "Repair documented" },
] as const;
export const SERVICE_SHOP_DEMO_TRIMS = ["Base", "Touring"] as const;

const profile = MECHANIC_GENERAL_PROFILES.SERVICE_SHOP;
const vehicle = { make: "Demo Motors", model: "R1", year: 2022 };
const application = { make: vehicle.make, model: vehicle.model, yearStart: vehicle.year, yearEnd: vehicle.year };
const operationId = "replace-inefficient-catalyst";
const componentCategory = repairOperations[operationId].componentCategory;
const catalog = [
  { reference: "DEMO-CAT-A", componentCategory, applications: [{ ...application, evidenceReference: "Sample catalog application A" }] },
  { reference: "DEMO-CAT-B", componentCategory, applications: [
    { ...application, evidenceReference: "Sample catalog application B", requiredVariant: "Touring" },
    { ...application, evidenceReference: "Sample catalog exclusion B", requiredVariant: "Base", fitmentDecision: "EXCLUDED" },
  ] },
  { reference: "DEMO-CAT-C", componentCategory, applications: [] },
  { reference: "DEMO-CAT-D", componentCategory, applications: [{ ...application, evidenceReference: "Sample catalog exclusion D", fitmentDecision: "EXCLUDED" }] },
] as const;

const documentedFinding = {
  id: "catalyst-fails-valid-monitor-with-inputs-verified",
  provenance: "VERIFIED_TEST",
  testConditions: ["same-bank-and-catalyst-configuration-confirmed", "applicable-calibration-and-monitor-procedure-confirmed",
    "new-valid-monitor-result-recorded", "catalyst-result-failed", "misfire-and-fuel-control-contributors-addressed",
    "relevant-exhaust-path-and-sensor-inputs-verified"],
} as const;

export function evaluateServiceShopRepairDemo(scenarioId: unknown, trim?: unknown) {
  const scenario = SERVICE_SHOP_REPAIR_CASES.find(({ id }) => id === scenarioId) ?? SERVICE_SHOP_REPAIR_CASES[0];
  const shopRepairOrder = scenario.id === "confirmed" ? "DEMO-RO-104" : undefined;
  const vehicleVariant = SERVICE_SHOP_DEMO_TRIMS.find((option) => option === trim);
  const ranking = rankVehicleInvestigation({
    familyId: "catalyst-efficiency-code", observations: ["My car has code P0420."],
    architecture: "GASOLINE", requirements: "CONFIRMED", findings: shopRepairOrder ? [documentedFinding] : [],
  }, { profile, intent: "DIAGNOSIS", grants: ["ASSESS_SYMPTOM"] });
  const qualifiedFinding = ranking.status === "RANKED" && ranking.candidates.some(({ assessment, evidence }) =>
    assessment === "SUPPORTED" && evidence.some(({ id, basis }) => id === documentedFinding.id && basis === "VERIFIED_TEST"));
  const result = evaluateRepairParts({
    operationId, safety: ranking.status === "SAFETY_FIRST" ? "IMMEDIATE" : "UNDETERMINED",
    verifiedFindingReference: qualifiedFinding ? shopRepairOrder : undefined, vehicle: { ...vehicle, vehicleVariant }, products: catalog,
  }, { profile, intent: "FITMENT", grants: ["CHECK_FITMENT", "FIND_PART"] });
  return { scenario: scenario.id, vehicleLabel: `${vehicle.year} ${vehicle.make} ${vehicle.model}`, vehicleVariant, shopRepairOrder, result };
}
