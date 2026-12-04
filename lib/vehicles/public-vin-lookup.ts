import { prisma } from "@/lib/prisma";
import { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";
import { projectVinVehicleData } from "@/lib/vehicles/vin-vehicle-data";
import { resolveVehicle } from "@/modules/vehicle-resolution/application/resolve-vehicle";
import {
  nhtsaVinIdentityProvider,
  prismaVehicleCatalogResolver,
} from "@/lib/vehicles/vehicle-resolution-adapters";
import { createVinFactoryConfigurationProof } from "@/lib/mechanic-assistant/factory-configuration";

export type PublicVinLookupResult =
  | { ok: true; href: string; source: "existing" | "nhtsa" }
  | { ok: false; reason: "decode_failed" | "invalid_vin" | "model_not_found" | "upstream_error"; message: string };

export async function lookupPublicVinIdentity(vin: string, includeFactoryConfiguration = false) {
  const existing = await prisma.vehicle.findUnique({
    where: { vin },
    select: { year: true, model: { select: { name: true, slug: true, make: { select: { name: true, slug: true } } } } },
  });
  if (existing) {
    const { make, name: model } = existing.model;
    const decoded = includeFactoryConfiguration ? await nhtsaVinIdentityProvider.decode(vin).catch(() => undefined) : undefined;
    const matches = decoded?.ok && decoded.identity.year === existing.year
      && decoded.identity.make.toLowerCase() === make.name.toLowerCase()
      && decoded.identity.model.toLowerCase() === model.toLowerCase();
    return {
      ok: true as const, make: make.name, model, year: existing.year,
      makeSlug: make.slug, modelSlug: existing.model.slug,
      factoryConfigurationProof: matches ? createVinFactoryConfigurationProof(vin, decoded.record) : undefined,
    };
  }

  const { resolution, providerRecord } = await resolveVehicle({
    request: { mode: "VIN", vin }, catalog: prismaVehicleCatalogResolver, vinProvider: nhtsaVinIdentityProvider,
  });
  const candidate = resolution.candidate;
  const factoryConfigurationProof = includeFactoryConfiguration && providerRecord && getDecodedVinIdentity(providerRecord)
    ? createVinFactoryConfigurationProof(vin, providerRecord) : undefined;
  if (resolution.status === "RESOLVED" && candidate && candidate.year !== null) return {
    ok: true as const, make: candidate.makeName, model: candidate.modelName, year: candidate.year,
    makeSlug: candidate.makeSlug, modelSlug: candidate.modelSlug, variant: candidate.variant, factoryConfigurationProof,
  };
  const decoded = providerRecord && getDecodedVinIdentity(providerRecord);
  if (decoded) return { ok: true as const, ...decoded, factoryConfigurationProof };
  return {
    ok: false as const,
    error: resolution.status === "PROVIDER_UNAVAILABLE" ? "VIN lookup is temporarily unavailable." : "This VIN could not be resolved. Choose a make and model instead.",
    status: resolution.status === "PROVIDER_UNAVAILABLE" ? 503 : 422,
  };
}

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
