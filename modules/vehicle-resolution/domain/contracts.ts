import type { z } from "zod";
import type { vehicleResolutionRequestSchema } from "./request-schema";

export const VEHICLE_RESOLUTION_CONTRACT_VERSION = "1.0.0" as const;

export type VehicleResolutionRequest = z.infer<typeof vehicleResolutionRequestSchema>;

export type VehicleResolutionEvidence = {
  id: string;
  provider: string;
  providerVersion: string;
  kind: "CATALOG" | "VIN_DECODE";
  usageRights: "PERMITTED_PUBLIC" | "LICENSED" | "UNKNOWN";
};

export type VehicleResolutionCandidate = {
  makeId: string;
  makeName: string;
  makeSlug: string;
  modelId: string;
  modelName: string;
  modelSlug: string;
  year: number | null;
  variant: string | null;
  match: "EXACT" | "NORMALIZED_EXACT" | "PARTIAL";
};

export type FactoryAttributes = {
  engine: string | null;
  transmission: string | null;
  drivetrain: string | null;
  source: "NHTSA_VPIC";
};
export type VehicleResolution = {
  contractVersion: typeof VEHICLE_RESOLUTION_CONTRACT_VERSION;
  mode: VehicleResolutionRequest["mode"];
  status: "RESOLVED" | "AMBIGUOUS" | "INSUFFICIENT_DATA" | "UNSUPPORTED" | "PROVIDER_UNAVAILABLE";
  vin: string | null;
  factoryAttributes?: FactoryAttributes;
  candidate: VehicleResolutionCandidate | null;
  candidates: VehicleResolutionCandidate[];
  unresolvedAttributes: string[];
  evidence: VehicleResolutionEvidence[];
};

export type CatalogVehicleCandidate = Omit<VehicleResolutionCandidate, "year" | "variant" | "match">;

export type VinProviderIdentity = {
  make: string;
  model: string;
  year: number;
  variant: string | null;
  factoryAttributes?: FactoryAttributes;
};

export type VinProviderDecodeResult<ProviderRecord = unknown> =
  | {
      ok: true;
      identity: VinProviderIdentity;
      record: ProviderRecord;
      evidence: VehicleResolutionEvidence;
    }
  | { ok: false; reason: "INVALID" | "NOT_FOUND" | "UNAVAILABLE" };

export type VehicleCatalogResolver = {
  findCandidates(make: string, model: string): Promise<CatalogVehicleCandidate[]>;
  evidence: VehicleResolutionEvidence;
};

export type VinIdentityProvider<ProviderRecord = unknown> = {
  decode(vin: string): Promise<VinProviderDecodeResult<ProviderRecord>>;
};
