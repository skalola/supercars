import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";
import { MECHANIC_ARCHITECTURES, type MechanicArchitecture } from "@/modules/mechanic-intelligence/domain/mechanic-100-family";
import { readStatedVehicleIdentities } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";
import type { VinDecodeRecord } from "@/lib/vehicles/vin-decoder";
import { getDecodedVinIdentity } from "@/lib/vehicles/vin-identity";

const ttlMs = 6 * 60 * 60 * 1000;
const proofSchema = z.strictObject({
  expiresAt: z.number().int().positive(),
  architectures: z.array(z.enum(MECHANIC_ARCHITECTURES)).max(MECHANIC_ARCHITECTURES.length),
  transmission: z.enum(["MANUAL_FRICTION_CLUTCH", "STEPPED_TORQUE_CONVERTER", "OTHER"]).optional(),
  vehicle: z.strictObject({ make: z.string().min(1).max(64), model: z.string().min(1).max(80), year: z.number().int() }),
  vinTag: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});

export function readVinFactoryDiagnosticConfiguration(record: VinDecodeRecord): FactoryDiagnosticConfiguration {
  const electrification = record.ElectrificationLevel?.trim() ?? "";
  const fuel = record.FuelTypePrimary?.trim() ?? "";
  let architectures: readonly MechanicArchitecture[] = [];
  if (/^(?:BEV\b|battery electric vehicle\b)/i.test(electrification) && (!fuel || /^electric$/i.test(fuel))) architectures = ["BATTERY_ELECTRIC"];
  if (/^(?:PHEV\b|plug[- ]in hybrid\b)/i.test(electrification)) architectures = ["PLUG_IN_HYBRID"];
  if (/^(?:(?:mild|strong) )?(?:HEV\b|hybrid electric vehicle\b)/i.test(electrification)) architectures = ["HYBRID"];
  if (!electrification || /^(?:not applicable|not available|n\/a|unknown)$/i.test(electrification)) {
    if (/^gasoline$/i.test(fuel)) architectures = ["GASOLINE", "HYBRID", "PLUG_IN_HYBRID"];
    if (/^diesel$/i.test(fuel)) architectures = ["DIESEL", "HYBRID", "PLUG_IN_HYBRID"];
  }
  const style = record.TransmissionStyle?.trim() ?? "";
  const transmission = /^(?:manual|manual\/standard)$/i.test(style) ? "MANUAL_FRICTION_CLUTCH"
    : /\b(?:dct|cvt|dual clutch|continuously variable|automated manual|direct drive|single[- ]speed)\b/i.test(style) ? "OTHER"
    : /\btorque converter\b/i.test(style) && /^(?:[2-9]|\d{2})$/.test(record.TransmissionSpeeds?.trim() ?? "") ? "STEPPED_TORQUE_CONVERTER"
    : undefined;
  return { architectures, transmission };
}

function digest(purpose: "proof" | "vin", value: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  return secret && createHmac("sha256", secret).update(`mechanic-vin-factory-v2:${purpose}:${value}`).digest();
}

function normalizeIdentityPart(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function createVinFactoryConfigurationProof(vin: string, record: VinDecodeRecord, now = Date.now()) {
  const status = record.ErrorCode?.split(",").map((code) => code.trim());
  if (record.VIN?.trim().toUpperCase() !== vin || !status?.length || !status.every((code) => code === "0")) return undefined;
  const identity = getDecodedVinIdentity(record);
  const tag = digest("vin", vin);
  const configuration = readVinFactoryDiagnosticConfiguration(record);
  if (!identity || !tag || (!configuration.architectures.length && !configuration.transmission)) return undefined;
  const vehicle = { make: normalizeIdentityPart(identity.make), model: normalizeIdentityPart(identity.model), year: identity.year };
  const proof = proofSchema.safeParse({ ...configuration, vehicle, vinTag: tag.toString("base64url"), expiresAt: now + ttlMs });
  if (!proof.success) return undefined;
  const payload = Buffer.from(JSON.stringify(proof.data)).toString("base64url");
  const signed = digest("proof", payload);
  return signed ? `${payload}.${signed.toString("base64url")}` : undefined;
}

export function readFactoryConfigurationProof(token: string | undefined, observations: readonly string[], now = Date.now()): FactoryDiagnosticConfiguration | undefined {
  if (!token || token.length > 700 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
  const [payload, encodedSignature] = token.split(".");
  const expected = digest("proof", payload);
  const submitted = Buffer.from(encodedSignature, "base64url");
  if (!expected || submitted.length !== expected.length || !timingSafeEqual(expected, submitted)) return undefined;
  try {
    const result = proofSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    if (result.success && result.data.expiresAt > now && result.data.expiresAt <= now + ttlMs) {
      const { architectures, transmission, vehicle, vinTag } = result.data;
      for (const observation of observations) {
        if (readStatedVehicleIdentities(observation).some(({ makeSlug, modelSlug, year }) => year !== vehicle.year
          || normalizeIdentityPart(makeSlug) !== vehicle.make || normalizeIdentityPart(modelSlug ?? "") !== vehicle.model)) return undefined;
        if (observation.match(/\b[A-HJ-NPR-Z0-9]{17}\b/gi)?.some((vin) => digest("vin", vin.toUpperCase())?.toString("base64url") !== vinTag)) return undefined;
      }
      return { architectures, transmission };
    }
  } catch { return undefined; }
}
