import { deleteStoredFile, isUploadableImageFile, uploadPublicImage } from "@/lib/media/upload-storage";
import {
  mediaRecordIdSchema,
  uploadedVehiclePhotoSchema,
  vehiclePhotoMetadataSchema,
  vehiclePhotoOrderSchema,
} from "@/lib/validation/media-inputs";
import {
  countVehiclePhotos,
  createVehiclePhoto,
  deleteVehiclePhotoRecord,
  findNextVehiclePhoto,
  findVehiclePhoto,
  listVehiclePhotoIds,
  promoteVehiclePhoto,
  saveVehiclePhotoOrder,
} from "../infrastructure/vehicle-photo-repository";

export async function uploadPhotoToVehicle(vehicleId: string, formData: FormData) {
  const file = formData.get("file");
  const { caption } = vehiclePhotoMetadataSchema.parse({ caption: String(formData.get("caption") || "") });
  if (!isUploadableImageFile(file)) throw new Error("No file provided.");

  const upload = await uploadPublicImage({ file, folder: `vehicles/${vehicleId}/photos` });
  const existingCount = await countVehiclePhotos(vehicleId);
  await createVehiclePhoto(vehicleId, {
    filePath: upload.url,
    caption,
    isHero: existingCount === 0,
    displayOrder: existingCount,
  });
}

export async function registerPhotoForVehicle(
  vehicleId: string,
  input: { url: string; pathname: string; caption?: string },
) {
  const upload = uploadedVehiclePhotoSchema.parse(input);
  const expectedPrefix = `vehicles/${vehicleId}/photos/`;
  if (!upload.pathname.startsWith(expectedPrefix)) {
    throw new Error("The uploaded photo does not belong to this vehicle.");
  }

  const uploadUrl = new URL(upload.url);
  const decodedPathname = decodeURIComponent(uploadUrl.pathname).replace(/^\//, "");
  if (!uploadUrl.hostname.endsWith(".blob.vercel-storage.com") || decodedPathname !== upload.pathname) {
    throw new Error("The uploaded photo location is invalid.");
  }

  const existingCount = await countVehiclePhotos(vehicleId);
  if (existingCount >= 100) {
    await deleteStoredFile(upload.url).catch(() => undefined);
    throw new Error("This vehicle gallery already contains the maximum of 100 photos.");
  }

  try {
    await createVehiclePhoto(vehicleId, {
      filePath: upload.url,
      caption: upload.caption,
      isHero: existingCount === 0,
      displayOrder: existingCount,
    });
  } catch (error) {
    await deleteStoredFile(upload.url).catch(() => undefined);
    throw error;
  }
}

export async function removePhotoFromVehicle(vehicleId: string, photoId: string) {
  const validPhotoId = mediaRecordIdSchema.parse(photoId);
  const photo = await findVehiclePhoto(validPhotoId);
  if (!photo || photo.vehicleId !== vehicleId) throw new Error("Photo not found.");

  await deleteStoredFile(photo.filePath);
  await deleteVehiclePhotoRecord(validPhotoId);
  if (photo.isHero) {
    const nextPhoto = await findNextVehiclePhoto(vehicleId);
    if (nextPhoto) await promoteVehiclePhoto(nextPhoto.id);
  }
}

export async function makeVehiclePhotoHero(vehicleId: string, photoId: string) {
  const validPhotoId = mediaRecordIdSchema.parse(photoId);
  const photos = await listVehiclePhotoIds(vehicleId, true);
  if (!photos.some((photo) => photo.id === validPhotoId)) throw new Error("Photo not found.");

  await saveVehiclePhotoOrder(vehicleId, [
    validPhotoId,
    ...photos.filter((photo) => photo.id !== validPhotoId).map((photo) => photo.id),
  ]);
}

export async function reorderPhotosForVehicle(vehicleId: string, photoIds: string[]) {
  const validPhotoIds = vehiclePhotoOrderSchema.parse(photoIds);
  const existingPhotos = await listVehiclePhotoIds(vehicleId);
  const existingIds = new Set(existingPhotos.map((photo) => photo.id));
  const submittedIds = new Set(validPhotoIds);
  if (
    validPhotoIds.length !== existingPhotos.length ||
    submittedIds.size !== validPhotoIds.length ||
    validPhotoIds.some((id) => !existingIds.has(id))
  ) {
    throw new Error("Photo order is out of date. Refresh and try again.");
  }

  await saveVehiclePhotoOrder(vehicleId, validPhotoIds);
}
