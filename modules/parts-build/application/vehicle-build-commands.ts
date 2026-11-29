import {
  deleteVehicleModificationInputSchema,
  vehicleInstalledPartInputSchema,
  vehicleModificationInputSchema,
} from "@/lib/validation/passport-inputs";
import {
  createOwnerReportedModification,
  installCatalogPart,
  removeVehicleBuildItem,
} from "../infrastructure/vehicle-build-repository";

export type AddVehicleModificationInput = {
  name: string;
  brand?: string;
  description?: string;
  installedDate?: string;
  categoryId?: string | null;
  hpGainOverride?: number | null;
  torqueGainOverride?: number | null;
};

export type AddVehicleInstalledPartInput = {
  partId: string;
  installedDate?: string;
  notes?: string;
  hpGainOverride?: number | null;
  torqueGainOverride?: number | null;
};

export type DeleteVehicleModificationInput = {
  modificationId?: string | null;
  installedPartId?: string | null;
};

export function addOwnerReportedModification(userId: string, vehicleId: string, data: AddVehicleModificationInput) {
  return createOwnerReportedModification(userId, vehicleId, vehicleModificationInputSchema.parse(data));
}

export function addCatalogPartToVehicle(userId: string, vehicleId: string, data: AddVehicleInstalledPartInput) {
  return installCatalogPart(userId, vehicleId, vehicleInstalledPartInputSchema.parse(data));
}

export function deleteVehicleBuildItem(vehicleId: string, data: DeleteVehicleModificationInput) {
  return removeVehicleBuildItem(vehicleId, deleteVehicleModificationInputSchema.parse(data));
}
