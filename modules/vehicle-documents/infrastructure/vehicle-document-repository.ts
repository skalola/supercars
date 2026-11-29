import { prisma } from "@/lib/prisma";

export type VehicleDocumentWrite = {
  ownerId: string;
  title: string;
  documentType: string;
  filePath: string;
};

export function createVehicleDocument(vehicleId: string, input: VehicleDocumentWrite) {
  return prisma.vehicleDocument.create({ data: { vehicleId, ...input } });
}

export function findVehicleDocument(documentId: string) {
  return prisma.vehicleDocument.findUnique({
    where: { id: documentId },
    select: { id: true, vehicleId: true, ownerId: true, filePath: true },
  });
}

export function deleteVehicleDocumentRecord(documentId: string) {
  return prisma.vehicleDocument.delete({ where: { id: documentId } });
}
