import type { VinDecodeRecord } from "@/lib/vehicles/vin-decoder";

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
