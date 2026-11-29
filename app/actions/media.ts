"use server";

import { enforceActionRateLimit } from "@/lib/security/action-rate-limit";
import {
  requireClaimedVehicleActionContext,
  revalidateClaimedVehiclePaths,
} from "@/app/actions/claimed-vehicle-action-context";
import {
  removePrivateVehicleDocument,
  uploadPrivateVehicleDocument,
} from "@/modules/vehicle-documents/application/vehicle-document-commands";
import {
  makeVehiclePhotoHero,
  registerPhotoForVehicle,
  removePhotoFromVehicle,
  reorderPhotosForVehicle,
  uploadPhotoToVehicle,
} from "@/modules/vehicle-media/application/vehicle-photo-commands";

// ----------------------------------------------------
// PHOTO ACTIONS
// ----------------------------------------------------

export async function uploadVehiclePhoto(vin: string, formData: FormData) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  await uploadPhotoToVehicle(vehicleId, formData);

  revalidateClaimedVehiclePaths(vin);
}

export async function registerUploadedVehiclePhoto(
  vin: string,
  input: { url: string; pathname: string; caption?: string },
) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });
  await registerPhotoForVehicle(vehicleId, input);

  revalidateClaimedVehiclePaths(vin);
}

export async function deleteVehiclePhoto(vin: string, photoId: string) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await removePhotoFromVehicle(vehicleId, photoId);

  revalidateClaimedVehiclePaths(vin);
}

export async function setHeroPhoto(vin: string, photoId: string) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await makeVehiclePhotoHero(vehicleId, photoId);

  revalidateClaimedVehiclePaths(vin);
}

export async function reorderVehiclePhotos(vin: string, photoIds: string[]) {
  const { vehicleId } = await requireClaimedVehicleActionContext(vin);
  await reorderPhotosForVehicle(vehicleId, photoIds);

  revalidateClaimedVehiclePaths(vin);
}

// ----------------------------------------------------
// DOCUMENT ACTIONS
// ----------------------------------------------------

export async function uploadVehicleDocument(vin: string, formData: FormData) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  await uploadPrivateVehicleDocument(userId, vehicleId, formData);

  revalidateClaimedVehiclePaths(vin);
}

export async function deleteVehicleDocument(vin: string, docId: string) {
  const { userId, vehicleId } = await requireClaimedVehicleActionContext(vin);
  await removePrivateVehicleDocument(userId, vehicleId, docId);

  revalidateClaimedVehiclePaths(vin);
}
