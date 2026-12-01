import { SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";
import { VEHICLE_RESOLUTION_CONTRACT_VERSION, type VehicleResolution } from "@/modules/vehicle-resolution/domain/contracts";
import { evaluateCommercialIntelligence } from "./evaluate-intelligence";
import { sandboxIntelligenceRepositories } from "../infrastructure/sandbox-repositories";

const scenarios = [
  { id: "recorded", label: "Ferrari F430 · Recorded service", fixture: SANDBOX_VEHICLE_FIXTURES[0], mileage: 32_000, lastServiceMiles: 20_000 },
  { id: "unknown", label: "Acura NSX · Missing service history", fixture: SANDBOX_VEHICLE_FIXTURES[1], mileage: 32_000, lastServiceMiles: null },
] as const;

export const SERVICE_SHOP_CASES = scenarios.map(({ id, label }) => ({ id, label }));

export async function evaluateServiceShopDemo(scenarioId: unknown) {
  const scenario = scenarios.find(({ id }) => id === scenarioId) ?? scenarios[0];
  const { make, model, year } = scenario.fixture;
  const candidate = {
    makeId: `sample-${make.toLowerCase()}`, makeName: make, makeSlug: make.toLowerCase(),
    modelId: `sample-${model.toLowerCase()}`, modelName: model, modelSlug: model.toLowerCase(),
    year, variant: null, match: "EXACT" as const,
  };
  const resolution: VehicleResolution = {
    contractVersion: VEHICLE_RESOLUTION_CONTRACT_VERSION, mode: "MODEL", status: "RESOLVED",
    vin: null, candidate, candidates: [candidate], unresolvedAttributes: [], evidence: [],
  };
  const evaluation = await evaluateCommercialIntelligence({
    request: {
      product: "SERVICE",
      vehicle: { mode: "MODEL", make, model, year },
      mileage: scenario.mileage,
      serviceRecords: scenario.lastServiceMiles === null ? []
        : [{ mileage: scenario.lastServiceMiles, description: "[Synthetic scheduled inspection]" }],
    },
    resolution,
    repositories: sandboxIntelligenceRepositories,
  });
  if ("error" in evaluation) throw new Error("Synthetic Service Shop fixture failed.");
  return { id: scenario.id, label: scenario.fixture.label, mileage: scenario.mileage, lastServiceMiles: scenario.lastServiceMiles, evaluation };
}
