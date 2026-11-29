import { prisma } from "@/lib/prisma";

export type VehiclePhotoWrite = {
  filePath: string;
  caption: string | null;
  isHero: boolean;
  displayOrder: number;
};

export function countVehiclePhotos(vehicleId: string) {
  return prisma.vehiclePhoto.count({ where: { vehicleId } });
}

export function createVehiclePhoto(vehicleId: string, input: VehiclePhotoWrite) {
  return prisma.vehiclePhoto.create({ data: { vehicleId, ...input } });
}

export function findVehiclePhoto(photoId: string) {
  return prisma.vehiclePhoto.findUnique({
    where: { id: photoId },
    select: { id: true, vehicleId: true, filePath: true, isHero: true },
  });
}

export function deleteVehiclePhotoRecord(photoId: string) {
  return prisma.vehiclePhoto.delete({ where: { id: photoId } });
}

export function findNextVehiclePhoto(vehicleId: string) {
  return prisma.vehiclePhoto.findFirst({
    where: { vehicleId },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
}

export function promoteVehiclePhoto(photoId: string) {
  return prisma.vehiclePhoto.update({ where: { id: photoId }, data: { isHero: true } });
}

export function listVehiclePhotoIds(vehicleId: string, ordered = false) {
  return prisma.vehiclePhoto.findMany({
    where: { vehicleId },
    select: { id: true },
    ...(ordered ? { orderBy: [{ displayOrder: "asc" as const }, { createdAt: "asc" as const }] } : {}),
  });
}

export function saveVehiclePhotoOrder(vehicleId: string, photoIds: string[]) {
  return prisma.$transaction([
    prisma.vehiclePhoto.updateMany({
      where: { vehicleId },
      data: { isHero: false },
    }),
    ...photoIds.map((id, index) =>
      prisma.vehiclePhoto.updateMany({
        where: { id, vehicleId },
        data: { displayOrder: index, isHero: index === 0 },
      }),
    ),
  ]);
}
