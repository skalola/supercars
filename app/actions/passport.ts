"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import {
  type CreateServiceBookingInput,
  createVehicleServiceBooking,
} from "@/modules/service-booking/application/create-service-booking";
import { requireClaimedVehicleOwner } from "@/modules/ownership/application/require-claimed-vehicle-owner";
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

function safeRevalidatePath(vin: string) {
  try {
    revalidatePath(`/vehicle/${vin}`);
    revalidatePath(`/vehicle/${vin}/edit`);
    revalidatePath("/garage");
  } catch {
    // Ignore in non-HTTP-request scope
  }
}

async function verifyOwnership(vin: string) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error("Unauthorized: Please sign in.");
  }

  return requireClaimedVehicleOwner(userId, vin);
}

export async function updateVehicleProfile(
  vin: string,
  data: UpdateVehicleProfileInput,
) {
  const { vehicleId } = await verifyOwnership(vin);
  await updateVehiclePassportProfile(vehicleId, data);

  safeRevalidatePath(vin);
}

export async function addVehicleModification(
  vin: string,
  data: AddVehicleModificationInput,
) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await addOwnerReportedModification(userId, vehicleId, data);

  safeRevalidatePath(vin);
}

export async function addVehicleInstalledPart(
  vin: string,
  data: AddVehicleInstalledPartInput,
) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await addCatalogPartToVehicle(userId, vehicleId, data);

  safeRevalidatePath(vin);
}

export async function deleteVehicleModification(
  vin: string,
  data: DeleteVehicleModificationInput,
) {
  const { vehicleId } = await verifyOwnership(vin);
  await deleteVehicleBuildItem(vehicleId, data);

  safeRevalidatePath(vin);
}

export async function addServiceRecord(
  vin: string,
  data: RecordVehicleServiceInput,
) {
  const { vehicleId } = await verifyOwnership(vin);
  await recordVehicleService(vehicleId, data);

  safeRevalidatePath(vin);
}

export async function completeMaintenanceItem(
  vin: string,
  data: CompleteVehicleMaintenanceInput,
) {
  const { vehicleId } = await verifyOwnership(vin);
  await completeVehicleMaintenance(vehicleId, data);

  safeRevalidatePath(vin);
}

export async function addVehicleAward(
  vin: string,
  data: AddVehicleAwardInput,
) {
  const { vehicleId } = await verifyOwnership(vin);
  await addVehiclePassportAward(vehicleId, data);

  safeRevalidatePath(vin);
}

export type { CreateServiceBookingInput };

export async function createServiceBookingPackage(input: CreateServiceBookingInput) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new Error("Unauthorized: Please sign in to book service.");
  }
  const result = await createVehicleServiceBooking(userId, input);
  safeRevalidatePath(result.vin);
  return {
    fulfillmentRequestId: result.fulfillmentRequestId,
    publicTransactionToken: result.publicTransactionToken,
    status: result.status,
  };
}
