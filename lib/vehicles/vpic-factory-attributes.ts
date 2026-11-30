import type { FactoryAttributes } from "@/modules/vehicle-resolution/domain/contracts";
import type { VinDecodeRecord } from "./vin-decoder";

export function readVpicFactoryAttributes(record: VinDecodeRecord): FactoryAttributes {
  return {
    source: "NHTSA_VPIC",
    engine: known(record.EngineModel),
    transmission: known(record.TransmissionStyle),
    drivetrain: known(record.DriveType),
  };
}

function known(value: string | null | undefined) {
  const normalized = value?.trim();
  return normalized && !/^(?:n\/a|not applicable|not available|unknown)$/i.test(normalized) ? normalized : null;
}
