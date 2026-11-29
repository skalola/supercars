"use server";

import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { enforceActionRateLimit } from "@/lib/security/action-rate-limit";
import { requireClaimedVehicleOwner } from "@/modules/ownership/application/require-claimed-vehicle-owner";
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

// ----------------------------------------------------
// PHOTO ACTIONS
// ----------------------------------------------------

export async function uploadVehiclePhoto(vin: string, formData: FormData) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  await uploadPhotoToVehicle(vehicleId, formData);

  safeRevalidatePath(vin);
}

export async function registerUploadedVehiclePhoto(
  vin: string,
  input: { url: string; pathname: string; caption?: string },
) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });
  await registerPhotoForVehicle(vehicleId, input);

  safeRevalidatePath(vin);
}

export async function deleteVehiclePhoto(vin: string, photoId: string) {
  const { vehicleId } = await verifyOwnership(vin);
  await removePhotoFromVehicle(vehicleId, photoId);

  safeRevalidatePath(vin);
}

export async function setHeroPhoto(vin: string, photoId: string) {
  const { vehicleId } = await verifyOwnership(vin);
  await makeVehiclePhotoHero(vehicleId, photoId);

  safeRevalidatePath(vin);
}

export async function reorderVehiclePhotos(vin: string, photoIds: string[]) {
  const { vehicleId } = await verifyOwnership(vin);
  await reorderPhotosForVehicle(vehicleId, photoIds);

  safeRevalidatePath(vin);
}

// ----------------------------------------------------
// DOCUMENT ACTIONS
// ----------------------------------------------------

export async function uploadVehicleDocument(vin: string, formData: FormData) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await enforceActionRateLimit({
    actorId: userId,
    action: "vehicle_upload",
    bucketKey: vehicleId,
    limit: 30,
    windowMs: 60 * 60 * 1000,
  });

  await uploadPrivateVehicleDocument(userId, vehicleId, formData);

  safeRevalidatePath(vin);
}

export async function deleteVehicleDocument(vin: string, docId: string) {
  const { userId, vehicleId } = await verifyOwnership(vin);
  await removePrivateVehicleDocument(userId, vehicleId, docId);

  safeRevalidatePath(vin);
}
