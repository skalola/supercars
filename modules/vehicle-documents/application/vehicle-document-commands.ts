import { deleteStoredFile, uploadPrivateFile } from "@/lib/media/upload-storage";
import { mediaRecordIdSchema, vehicleDocumentMetadataSchema } from "@/lib/validation/media-inputs";
import {
  createVehicleDocument,
  deleteVehicleDocumentRecord,
  findVehicleDocument,
} from "../infrastructure/vehicle-document-repository";

export async function uploadPrivateVehicleDocument(userId: string, vehicleId: string, formData: FormData) {
  const file = formData.get("file");
  const metadata = vehicleDocumentMetadataSchema.parse({
    title: String(formData.get("title") || ""),
    documentType: String(formData.get("documentType") || ""),
  });
  if (!isUploadableFile(file)) throw new Error("No file provided.");

  const upload = await uploadPrivateFile({ file, folder: `vehicles/${vehicleId}/documents` });
  await createVehicleDocument(vehicleId, {
    ownerId: userId,
    title: metadata.title,
    documentType: metadata.documentType,
    filePath: upload.url,
  });
}

export async function removePrivateVehicleDocument(userId: string, vehicleId: string, documentId: string) {
  const validDocumentId = mediaRecordIdSchema.parse(documentId);
  const document = await findVehicleDocument(validDocumentId);
  if (!document || document.vehicleId !== vehicleId || document.ownerId !== userId) {
    throw new Error("Document not found.");
  }

  await deleteStoredFile(document.filePath);
  await deleteVehicleDocumentRecord(validDocumentId);
}

function isUploadableFile(value: FormDataEntryValue | null): value is File {
  return typeof File !== "undefined" && value instanceof File && value.size > 0;
}
