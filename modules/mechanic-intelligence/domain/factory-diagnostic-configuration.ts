import type { MechanicArchitecture, MechanicTransmission } from "./mechanic-100-family";

export type FactoryDiagnosticConfiguration = {
  architectures: readonly MechanicArchitecture[];
  transmission?: MechanicTransmission;
};
