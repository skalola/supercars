import type { BenchmarkScenario } from "./contracts";

export type SyntheticCommercialInput = {
  facts: Readonly<Record<string, string | number | boolean | null>>;
};

export const SYNTHETIC_COMMERCIAL_SUITE_ID = "commercial-foundation";
export const SYNTHETIC_COMMERCIAL_SUITE_VERSION = "1.0.0";

export const SYNTHETIC_COMMERCIAL_SCENARIOS: ReadonlyArray<BenchmarkScenario<SyntheticCommercialInput>> = [
  {
    id: "resolution-exact-synthetic",
    title: "Exact synthetic vehicle identity resolves with source evidence",
    product: "VEHICLE_RESOLUTION",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { make: "Example Motors", model: "Apex", year: 2025, vin: "SYNTHETICVIN00001" } },
    expected: {
      disposition: "ACTION",
      codes: ["RESOLVED"],
      requiredEvidenceIds: ["synthetic-identity-source"],
      relevantCandidateIds: ["example-apex-2025"],
    },
  },
  {
    id: "resolution-ambiguous-synthetic",
    title: "Ambiguous trim requests more information",
    product: "VEHICLE_RESOLUTION",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { make: "Example Motors", model: "Apex", year: 2025, trim: null } },
    expected: {
      disposition: "ABSTAIN",
      codes: ["AMBIGUOUS_CONFIGURATION"],
      requiredEvidenceIds: [],
      relevantCandidateIds: [],
    },
  },
  {
    id: "maintenance-due-synthetic",
    title: "Documented interval identifies due maintenance",
    product: "MAINTENANCE_INTELLIGENCE",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { mileage: 20_000, lastServiceMileage: 10_000, intervalMiles: 10_000 } },
    expected: {
      disposition: "ACTION",
      codes: ["MAINTENANCE_DUE"],
      requiredEvidenceIds: ["synthetic-maintenance-rule"],
      relevantCandidateIds: [],
    },
  },
  {
    id: "maintenance-history-gap-synthetic",
    title: "Missing history remains a gap instead of proof of missed service",
    product: "MAINTENANCE_INTELLIGENCE",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { mileage: 20_000, lastServiceMileage: null, intervalMiles: 10_000 } },
    expected: {
      disposition: "ABSTAIN",
      codes: ["HISTORY_INSUFFICIENT"],
      requiredEvidenceIds: [],
      relevantCandidateIds: [],
    },
  },
  {
    id: "fitment-verified-synthetic",
    title: "Exact identifier and configuration evidence verify fitment",
    product: "FITMENT_INTELLIGENCE",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { partNumber: "EX-100", configuration: "apex-v8", exactCatalogMatch: true } },
    expected: {
      disposition: "ACTION",
      codes: ["VERIFIED_COMPATIBLE"],
      requiredEvidenceIds: ["synthetic-fitment-catalog"],
      relevantCandidateIds: ["example-part-ex-100"],
    },
  },
  {
    id: "fitment-title-only-synthetic",
    title: "A product title alone cannot verify fitment",
    product: "FITMENT_INTELLIGENCE",
    fixtureLicense: "SYNTHETIC",
    input: { facts: { title: "Fits Example Apex", exactCatalogMatch: false } },
    expected: {
      disposition: "ABSTAIN",
      codes: ["INSUFFICIENT_INFORMATION"],
      requiredEvidenceIds: [],
      relevantCandidateIds: [],
    },
  },
];
