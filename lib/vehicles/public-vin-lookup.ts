import { prisma } from "@/lib/prisma";
import { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";
import { projectVinVehicleData } from "@/lib/vehicles/vin-vehicle-data";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import {
  nhtsaVinIdentityProvider,
  prismaVehicleCatalogResolver,
} from "@/lib/vehicles/vehicle-resolution-adapters";

export type PublicVinLookupResult =
  | { ok: true; href: string; source: "existing" | "nhtsa" }
  | { ok: false; reason: "decode_failed" | "invalid_vin" | "model_not_found" | "upstream_error"; message: string };

export async function lookupOrCreatePublicVehicle(vin: string): Promise<PublicVinLookupResult> {
  const existingVehicle = await prisma.vehicle.findUnique({
    where: { vin },
    select: { vin: true },
  });
  if (existingVehicle) {
    return { ok: true, href: `/vehicle/${vin}`, source: "existing" };
  }

  const resolved = await resolveVehicle({
    request: { mode: "VIN", vin },
    catalog: prismaVehicleCatalogResolver,
    vinProvider: nhtsaVinIdentityProvider,
  });
  if (resolved.resolution.status === "PROVIDER_UNAVAILABLE") {
    return { ok: false, reason: "upstream_error", message: "VIN lookup is temporarily unavailable. Try again." };
  }
  if (resolved.resolution.status === "INSUFFICIENT_DATA" || !resolved.providerRecord) {
    return { ok: false, reason: "invalid_vin", message: "NHTSA did not recognize this as a valid complete VIN." };
  }
  if (
    resolved.resolution.status !== "RESOLVED"
    || !resolved.resolution.candidate
    || resolved.resolution.candidate.year === null
  ) {
    const decodedIdentity = getDecodedVinIdentity(resolved.providerRecord);
    return decodedIdentity
      ? {
          ok: false,
          reason: "model_not_found",
          message: resolved.resolution.status === "AMBIGUOUS"
            ? `NHTSA decoded this as ${decodedIdentity.make} ${decodedIdentity.model}, but multiple catalog models matched.`
            : `NHTSA decoded this as ${decodedIdentity.make} ${decodedIdentity.model}, but that model is not in our catalog yet.`,
        }
      : { ok: false, reason: "decode_failed", message: "NHTSA could not decode this VIN." };
  }

  await prisma.vehicle.upsert({
    where: { vin },
    update: {},
    create: {
      vin,
      modelId: resolved.resolution.candidate.modelId,
      year: resolved.resolution.candidate.year,
      status: "UNCLAIMED",
      ownerId: null,
      ...projectVinVehicleData(resolved.providerRecord),
    },
    select: { id: true },
  });

  return { ok: true, href: `/vehicle/${vin}`, source: "nhtsa" };
}

export { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";
