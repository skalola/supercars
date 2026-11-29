import type { IntelligenceRepositories } from "../domain/contracts";
import { SANDBOX_PART_ID } from "@/modules/enterprise/domain/sandbox-policy";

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
    return {
      id: SANDBOX_PART_ID,
      name: "Synthetic demonstration component",
      partNumber: "SCD-DEMO-001",
      assertions: [{
        id: "synthetic-fitment-catalog",
        outcome: "COMPATIBLE",
        makeId: vehicle.makeId,
        modelId: vehicle.modelId,
        yearStart: vehicle.year,
        yearEnd: vehicle.year,
        variant: vehicle.variant,
        engine: null,
        transmission: null,
        drivetrain: null,
        confidence: "VERIFIED",
        source: "SupercarDash synthetic benchmark fixture",
      }],
    };
  },
};
