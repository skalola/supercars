import { prisma } from "@/lib/prisma";

export function getPrivateVehicleAuthorityRecord(vin: string) {
  return prisma.vehicle.findUnique({
    where: { vin },
    select: { ownerId: true, modelId: true, status: true, inventoryStatus: true },
  });
}

export function getPrivateGarageMembership(userId: string, modelId: string) {
  return prisma.garageItem.findUnique({
    where: { userId_modelId: { userId, modelId } },
    select: { id: true },
  });
}
