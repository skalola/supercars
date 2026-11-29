import { prisma } from "@/lib/prisma";
import { findCatalogModel } from "@/lib/vehicles/vin-catalog";
import { decodeVinWithNhtsa, type VinDecodeRecord } from "@/lib/vehicles/vin-decoder";
import { projectVinVehicleData } from "@/lib/vehicles/vin-vehicle-data";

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

  const decoded = await decodeVinWithNhtsa(vin);
  if (!decoded.ok) {
    return decoded.reason === "upstream_error"
      ? { ok: false, reason: "upstream_error", message: "VIN lookup is temporarily unavailable. Try again." }
      : { ok: false, reason: "decode_failed", message: "NHTSA could not decode this VIN." };
  }

  const decodedIdentity = getDecodedVinIdentity(decoded.record);
  if (!decodedIdentity) {
    return { ok: false, reason: "invalid_vin", message: "NHTSA did not recognize this as a valid complete VIN." };
  }

  const model = await findCatalogModel(decodedIdentity.make, decodedIdentity.model);
  if (!model) {
    return {
      ok: false,
      reason: "model_not_found",
      message: `NHTSA decoded this as ${decodedIdentity.make} ${decodedIdentity.model}, but that model is not in our catalog yet.`,
    };
  }

  await prisma.vehicle.upsert({
    where: { vin },
    update: {},
    create: {
      vin,
      modelId: model.id,
      year: decodedIdentity.year,
      status: "UNCLAIMED",
      ownerId: null,
      ...projectVinVehicleData(decoded.record),
    },
    select: { id: true },
  });

  return { ok: true, href: `/vehicle/${vin}`, source: "nhtsa" };
}

export function getDecodedVinIdentity(record: VinDecodeRecord) {
  const make = record.Make?.trim();
  const model = record.Model?.trim();
  const year = Number(record.ModelYear);
  const errorCodes = record.ErrorCode?.split(",").map((code) => code.trim()).filter(Boolean) ?? [];
  const decodedCleanly = errorCodes.length === 0 || errorCodes.every((code) => code === "0");

  if (!decodedCleanly || !make || !model || !Number.isInteger(year) || year < 1886 || year > new Date().getFullYear() + 2) {
    return null;
  }

  return { make, model, year };
}
