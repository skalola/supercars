import { prisma } from "@/lib/prisma";

// Private projection for a verified owner. No documents, costs, contact details or service narratives.
export function readOwnerDiagnosticMemory(userId: string, vehicleId: string) {
  return prisma.vehicle.findFirst({
    where: { id: vehicleId, ownerId: userId, status: "CLAIMED" },
    select: {
      modelId: true,
      year: true,
      mileage: true,
      fuelType: true,
      transmission: true,
      model: { select: { slug: true, make: { select: { slug: true } } } },
      modifications: { select: { name: true }, take: 8, orderBy: [{ updatedAt: "desc" }, { id: "asc" }] },
      serviceRecords: {
        select: { serviceDate: true, mileage: true },
        take: 8,
        orderBy: [{ serviceDate: "desc" }, { id: "asc" }],
      },
    },
  });
}

export function findDiagnosticVariant(modelId: string, variantId: string) {
  return prisma.modelVariant.findFirst({ where: { id: variantId, modelId }, select: { id: true } });
}
