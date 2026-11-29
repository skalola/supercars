import { prisma } from "@/lib/prisma";

export type VehicleProfileWrite = {
  exteriorColor: string | null;
  interiorColor: string | null;
  currentMileage: number | null;
  ownerNotes: string | null;
};

export type VehicleAwardWrite = {
  title: string;
  eventName: string | null;
  awardDate: Date | null;
  description: string | null;
};

export function saveVehicleProfile(vehicleId: string, input: VehicleProfileWrite) {
  return prisma.$transaction([
    prisma.vehicleProfile.upsert({
      where: { vehicleId },
      update: input,
      create: { vehicleId, ...input },
    }),
    prisma.vehicle.update({
      where: { id: vehicleId },
      data: { mileage: input.currentMileage },
    }),
  ]);
}

export function createVehicleAward(vehicleId: string, input: VehicleAwardWrite) {
  return prisma.vehicleAward.create({ data: { vehicleId, ...input } });
}
