import { prisma } from "@/lib/prisma";

export function findServiceBookingCustomer(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: { name: true, username: true, email: true },
  });
}

export function findServiceBookingVehicle(vin: string) {
  return prisma.vehicle.findUnique({
    where: { vin },
    select: {
      id: true,
      ownerId: true,
      status: true,
      vin: true,
      year: true,
      model: {
        select: {
          name: true,
          make: { select: { name: true } },
        },
      },
      profile: { select: { currentMileage: true } },
    },
  });
}

export function countOwnerVehicleDocuments(vehicleId: string, ownerId: string) {
  return prisma.vehicleDocument.count({ where: { vehicleId, ownerId } });
}
