import { prisma } from "@/lib/prisma";

export type ServiceHistoryWrite = {
  serviceDate: Date;
  mileage?: number | null;
  shopName?: string | null;
  description?: string | null;
  cost?: number | null;
};

export function createServiceHistoryRecord(vehicleId: string, input: ServiceHistoryWrite) {
  return prisma.serviceRecord.create({ data: { vehicleId, ...input } });
}

export function createMaintenanceCompletion(
  vehicleId: string,
  input: ServiceHistoryWrite & { mileage: number },
) {
  return prisma.$transaction(async (tx) => {
    const record = await tx.serviceRecord.create({ data: { vehicleId, ...input } });
    const profile = await tx.vehicleProfile.findUnique({
      where: { vehicleId },
      select: { currentMileage: true },
    });

    if (!profile || profile.currentMileage === null || input.mileage > profile.currentMileage) {
      await tx.vehicleProfile.upsert({
        where: { vehicleId },
        update: { currentMileage: input.mileage },
        create: { vehicleId, currentMileage: input.mileage },
      });
    }

    return record;
  });
}
