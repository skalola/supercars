import { readVpicFactoryAttributes } from "./vpic-factory-attributes";
import type { VinDecodeRecord } from "@/lib/vehicles/vin-decoder";
import { decodeVinWithNhtsa } from "@/lib/vehicles/vin-decoder";
import { findCatalogModelCandidates } from "@/lib/vehicles/vin-catalog";
import { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";
import type {
  VehicleCatalogResolver,
  VinIdentityProvider,
} from "@/modules/vehicle-resolution/domain/contracts";
import { createBoundedVinProviderCache } from "@/modules/vehicle-resolution/application/cached-vin-provider";

export const prismaVehicleCatalogResolver: VehicleCatalogResolver = {
  evidence: {
    id: "supercardash-catalog-v1",
    provider: "SupercarDash reviewed catalog",
    providerVersion: "1",
    kind: "CATALOG",
    usageRights: "PERMITTED_PUBLIC",
  },
  findCandidates: findCatalogModelCandidates,
};

const uncachedNhtsaVinIdentityProvider: VinIdentityProvider<VinDecodeRecord> = {
  async decode(vin) {
    const decoded = await decodeVinWithNhtsa(vin);
    if (!decoded.ok) {
      return {
        ok: false,
        reason: decoded.reason === "upstream_error" || decoded.reason === "invalid_response"
          ? "UNAVAILABLE"
          : "NOT_FOUND",
      };
    }
    const identity = getDecodedVinIdentity(decoded.record);
    if (!identity) return { ok: false, reason: "INVALID" };
    return {
      ok: true,
      identity: { ...identity, variant: decoded.record.Trim?.trim() || null, factoryAttributes: readVpicFactoryAttributes(decoded.record) },
      record: decoded.record,
      evidence: {
        id: "nhtsa-vpic-decode",
        provider: "NHTSA vPIC",
        providerVersion: "DecodeVinValues",
        kind: "VIN_DECODE",
        usageRights: "PERMITTED_PUBLIC",
      },
    };
  },
};

export const nhtsaVinIdentityProvider = createBoundedVinProviderCache({
  provider: uncachedNhtsaVinIdentityProvider,
  ttlMs: 6 * 60 * 60 * 1000,
  maxEntries: 500,
});
