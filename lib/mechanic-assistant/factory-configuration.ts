import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { FactoryDiagnosticConfiguration } from "@/modules/mechanic-intelligence/domain/factory-diagnostic-configuration";
import { MECHANIC_ARCHITECTURES, type MechanicArchitecture } from "@/modules/mechanic-intelligence/domain/mechanic-100-family";
import type { VinDecodeRecord } from "@/lib/vehicles/vin-decoder";

const ttlMs = 6 * 60 * 60 * 1000;
const proofSchema = z.strictObject({
  expiresAt: z.number().int().positive(),
  architectures: z.array(z.enum(MECHANIC_ARCHITECTURES)).max(MECHANIC_ARCHITECTURES.length),
  transmission: z.enum(["MANUAL_FRICTION_CLUTCH", "STEPPED_TORQUE_CONVERTER", "OTHER"]).optional(),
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

function signature(payload: string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  return secret && createHmac("sha256", secret).update(`mechanic-vin-factory-v1:${payload}`).digest();
}

export function createFactoryConfigurationProof(configuration: FactoryDiagnosticConfiguration, now = Date.now()) {
  if (!configuration.architectures.length && !configuration.transmission) return undefined;
  const payload = Buffer.from(JSON.stringify({ ...configuration, expiresAt: now + ttlMs })).toString("base64url");
  const signed = signature(payload);
  return signed ? `${payload}.${signed.toString("base64url")}` : undefined;
}

export function createVinFactoryConfigurationProof(vin: string, record: VinDecodeRecord) {
  const status = record.ErrorCode?.split(",").map((code) => code.trim());
  if (record.VIN?.trim().toUpperCase() !== vin || !status?.length || !status.every((code) => code === "0")) return undefined;
  return createFactoryConfigurationProof(readVinFactoryDiagnosticConfiguration(record));
}

export function readFactoryConfigurationProof(token: string | undefined, now = Date.now()): FactoryDiagnosticConfiguration | undefined {
  if (!token || token.length > 700 || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)) return undefined;
  const [payload, encodedSignature] = token.split(".");
  const expected = signature(payload);
  const submitted = Buffer.from(encodedSignature, "base64url");
  if (!expected || submitted.length !== expected.length || !timingSafeEqual(expected, submitted)) return undefined;
  try {
    const result = proofSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    if (result.success && result.data.expiresAt > now && result.data.expiresAt <= now + ttlMs) {
      const { architectures, transmission } = result.data;
      return { architectures, transmission };
    }
  } catch { return undefined; }
}
