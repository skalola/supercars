import { prisma } from "@/lib/prisma";

type OwnerReportedModification = {
  name: string;
  brand: string | null;
  description: string | null;
  installedDate: string | null;
  categoryId: string | null;
  hpGainOverride: number | null;
  torqueGainOverride: number | null;
};

type CatalogPartInstallation = {
  partId: string;
  installedDate: string | null;
  notes: string | null;
  hpGainOverride: number | null;
  torqueGainOverride: number | null;
};

export function createOwnerReportedModification(
  userId: string,
  vehicleId: string,
  input: OwnerReportedModification,
) {
  return prisma.$transaction(async (tx) => {
    const modification = await tx.vehicleModification.create({
      data: {
        vehicleId,
        name: input.name,
        brand: input.brand,
        description: input.description,
        installedDate: input.installedDate,
      },
    });
    await tx.vehicleInstalledPart.create({
      data: {
        vehicleId,
        userId,
        legacyModificationId: modification.id,
        categoryId: input.categoryId,
        customName: input.name,
        customBrandName: input.brand,
        installedDate: input.installedDate,
        notes: input.description,
        hpGainOverride: input.hpGainOverride,
        torqueGainOverride: input.torqueGainOverride,
        verificationStatus: "OWNER_REPORTED",
      },
    });
  });
}

export async function installCatalogPart(userId: string, vehicleId: string, input: CatalogPartInstallation) {
  const part = await prisma.performancePart.findUnique({
    where: { id: input.partId },
    select: {
      id: true,
      name: true,
      description: true,
      categoryId: true,
      componentTypeId: true,
      status: true,
      brand: { select: { name: true } },
      category: { select: { name: true } },
    },
  });
  if (!part || part.status === "INACTIVE") throw new Error("Catalog part is unavailable.");

  const existingInstall = await prisma.vehicleInstalledPart.findFirst({
    where: { vehicleId, partId: part.id, installStatus: "INSTALLED" },
    select: { id: true },
  });
  if (existingInstall) throw new Error("This part is already installed on the vehicle.");

  return prisma.$transaction(async (tx) => {
    const modification = await tx.vehicleModification.create({
      data: {
        vehicleId,
        name: part.name,
        brand: part.brand.name,
        description: input.notes || part.description || part.category.name,
        installedDate: input.installedDate,
      },
    });
    await tx.vehicleInstalledPart.create({
      data: {
        vehicleId,
        userId,
        partId: part.id,
        legacyModificationId: modification.id,
        categoryId: part.categoryId,
        componentTypeId: part.componentTypeId,
        installedDate: input.installedDate,
        notes: input.notes,
        hpGainOverride: input.hpGainOverride,
        torqueGainOverride: input.torqueGainOverride,
        verificationStatus: "OWNER_REPORTED",
      },
    });
  });
}

export function removeVehicleBuildItem(
  vehicleId: string,
  input: { modificationId: string | null; installedPartId: string | null },
) {
  return prisma.$transaction(async (tx) => {
    const installedPart = input.installedPartId
      ? await tx.vehicleInstalledPart.findFirst({
          where: { id: input.installedPartId, vehicleId },
          select: { id: true, legacyModificationId: true },
        })
      : input.modificationId
        ? await tx.vehicleInstalledPart.findFirst({
            where: { legacyModificationId: input.modificationId, vehicleId },
            select: { id: true, legacyModificationId: true },
          })
        : null;
    const targetModificationId = input.modificationId || installedPart?.legacyModificationId || null;

    if (installedPart) await tx.vehicleInstalledPart.delete({ where: { id: installedPart.id } });
    if (targetModificationId) {
      const deleted = await tx.vehicleModification.deleteMany({ where: { id: targetModificationId, vehicleId } });
      if (!installedPart && deleted.count === 0) throw new Error("Modification not found.");
    } else if (!installedPart) {
      throw new Error("Modification not found.");
    }
  });
}
