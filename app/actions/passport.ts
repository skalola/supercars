"use server";

import { auth } from "@/auth";
import {
  requireClaimedVehicleActionContext,
  revalidateClaimedVehiclePaths,
} from "@/app/actions/claimed-vehicle-action-context";
import {
  type CreateServiceBookingInput,
  createVehicleServiceBooking,
} from "@/modules/service-booking/application/create-service-booking";
import {
  addCatalogPartToVehicle,
  type AddVehicleInstalledPartInput,
  addOwnerReportedModification,
  type AddVehicleModificationInput,
  deleteVehicleBuildItem,
  type DeleteVehicleModificationInput,
} from "@/modules/parts-build/application/vehicle-build-commands";
import {
  completeVehicleMaintenance,
  type CompleteVehicleMaintenanceInput,
  recordVehicleService,
  type RecordVehicleServiceInput,
} from "@/modules/service-intelligence/application/service-history-commands";
import {
  type AddVehicleAwardInput,
  addVehiclePassportAward,
  type UpdateVehicleProfileInput,
  updateVehiclePassportProfile,
} from "@/modules/vehicle-passport/application/passport-commands";

export async function updateVehicleProfile(
  vin: string,
  data: UpdateVehicleProfileInput,
) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await updateVehiclePassportProfile(vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function addVehicleModification(
  vin: string,
  data: AddVehicleModificationInput,
) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await addOwnerReportedModification(userId, vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function addVehicleInstalledPart(
  vin: string,
  data: AddVehicleInstalledPartInput,
) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await addCatalogPartToVehicle(userId, vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function deleteVehicleModification(
  vin: string,
  data: DeleteVehicleModificationInput,
) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await deleteVehicleBuildItem(vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function addServiceRecord(
  vin: string,
  data: RecordVehicleServiceInput,
) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await recordVehicleService(vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function completeMaintenanceItem(
  vin: string,
  data: CompleteVehicleMaintenanceInput,
) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await completeVehicleMaintenance(vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export async function addVehicleAward(
  vin: string,
  data: AddVehicleAwardInput,
) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await addVehiclePassportAward(vehicleId, data);

  revalidateClaimedVehiclePaths(vin);
}

export type { CreateServiceBookingInput };

export async function createServiceBookingPackage(input: CreateServiceBookingInput) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error("Unauthorized: Please sign in to book service.");
  }
  const result = await createVehicleServiceBooking(userId, input);
  revalidateClaimedVehiclePaths(result.vin);
  return {
    fulfillmentRequestId: result.fulfillmentRequestId,
    publicTransactionToken: result.publicTransactionToken,
    status: result.status,
  };
}
