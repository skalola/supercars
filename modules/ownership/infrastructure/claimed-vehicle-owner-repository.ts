import { prisma } from "@/lib/prisma";

export function findVehicleOwnershipRecord(vin: string) {
  return prisma.vehicle.findUnique({
    where: { vin },
    select: { id: true, ownerId: true, status: true },
  });
}
