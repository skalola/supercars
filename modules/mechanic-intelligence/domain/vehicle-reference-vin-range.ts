import { vinClaimSchema } from "@/lib/validation/transaction-inputs";

type VinProductionRange = readonly [prefix: string, firstSerial: number, lastSerial: number];

export type VehicleReferenceVinRange = {
  modelYear: number;
  yearCode: string;
  ranges: readonly VinProductionRange[];
};

export function matchesVehicleReferenceVin(range: VehicleReferenceVinRange, vin: string | undefined): boolean | undefined {
  const parsed = vinClaimSchema.safeParse(vin);
  if (!parsed.success) return undefined;
  const serial = parsed.data.slice(-6);
  if (parsed.data[9] !== range.yearCode || !/^\d{6}$/.test(serial)) return false;
  const sequence = Number(serial);
  return range.ranges.some(([prefix, first, last]) => parsed.data.startsWith(prefix) && sequence >= first && sequence <= last);
}
