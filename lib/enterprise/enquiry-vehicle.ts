import "server-only";
import { enquiryVehiclesConflict, type inferEnquiryVehicle } from "@/modules/demand-recovery/domain/enquiry-context";
import { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import { nhtsaVinIdentityProvider, prismaVehicleCatalogResolver } from "@/lib/vehicles/vehicle-resolution-adapters";

export async function resolveAssistantVin(vehicle: { mode: "VIN"; vin: string }) {
  const { resolution, providerRecord } = await resolveVehicle({
    request: vehicle, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider,
  });
  const candidate = resolution.candidate;
  const decoded = providerRecord && getDecodedVinIdentity(providerRecord);
  const identity = candidate && resolution.status === "RESOLVED"
    ? { make: candidate.makeName, model: candidate.modelName, year: candidate.year ?? undefined } : decoded;
  return {
    fields: identity ? { vin: vehicle.vin, ...identity } : undefined,
    saved: identity ? { ...vehicle, identity: { ...identity, variant: providerRecord?.Trim?.trim() || null } } : undefined,
    unavailable: resolution.status === "PROVIDER_UNAVAILABLE",
  };
}

export async function vehiclesConflict(left: NonNullable<ReturnType<typeof inferEnquiryVehicle>>, right: NonNullable<ReturnType<typeof inferEnquiryVehicle>>) {
  if (left.mode === right.mode) return enquiryVehiclesConflict(left, right);
  const vin = left.mode === "VIN" ? left : right.mode === "VIN" ? right : null;
  const model = left.mode === "MODEL" ? left : right.mode === "MODEL" ? right : null;
  if (!vin || !model) return false;
  const decoded = await nhtsaVinIdentityProvider.decode(vin.vin);
  return !decoded.ok || enquiryVehiclesConflict({ mode: "MODEL", make: decoded.identity.make, model: decoded.identity.model, year: decoded.identity.year ?? undefined }, model);
}
