import type { IntelligenceRepositories } from "../domain/contracts";
import { SANDBOX_PART_ID, SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

export const sandboxIntelligenceRepositories: IntelligenceRepositories = {
  async maintenanceRules() {
    return [{
      id: "synthetic-maintenance-rule",
      serviceName: "Synthetic scheduled inspection",
      description: "Demonstration interval for evaluating the API contract; not vehicle-specific service guidance.",
      intervalMiles: 10_000,
      intervalMonths: null,
      priority: "REQUIRED",
      relatedPartTypeIds: [],
      evidence: {
        id: "synthetic-maintenance-rule",
        sourceType: "DERIVED",
        sourceName: "SupercarDash synthetic benchmark fixture",
        sourceUrl: null,
        usageRights: "PERMITTED",
        verificationStatus: "VERIFIED",
        capturedAt: new Date("2026-11-29T00:00:00.000Z"),
      },
    }];
  },
  async mechanicRecommendations() {
    return { recommendations: [], evidence: [] };
  },
  async fitmentPart(partId, vehicle) {
    if (partId !== SANDBOX_PART_ID) return null;
    const fixture = SANDBOX_VEHICLE_FIXTURES.find(row => row.make.toLowerCase() === vehicle.makeSlug && row.model.toLowerCase() === vehicle.modelSlug);
    return {
      id: SANDBOX_PART_ID,
      name: "Synthetic demonstration component",
      partNumber: "SCD-DEMO-001",
      assertions: fixture ? [{
        id: "synthetic-fitment-catalog",
        outcome: "COMPATIBLE",
        makeId: vehicle.makeId,
        modelId: vehicle.modelId,
        yearStart: fixture.year,
        yearEnd: fixture.year,
        variant: null,
        engine: null,
        transmission: null,
        drivetrain: null,
        confidence: "VERIFIED",
        source: "SupercarDash synthetic benchmark fixture",
      }] : [],
    };
  },
};
