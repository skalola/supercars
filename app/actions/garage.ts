"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { garageAlertInputSchema, garageItemIdSchema } from "@/lib/validation/community-inputs";
import { releaseVehicleOwnership } from "@/lib/vehicles/ownership-service";

type GarageAlertType = "price" | "listing";

export async function toggleGarageItem(modelId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "unauthenticated" };
  }
  const userId = session.user.id;
  modelId = garageItemIdSchema.parse(modelId);

  const existing = await prisma.garageItem.findUnique({
    where: {
      userId_modelId: {
        userId,
        modelId,
      },
    },
  });

  if (existing) {
    // Remove the garage item
    await prisma.garageItem.delete({
      where: { id: existing.id },
    });

    // A saved model is a preference. Removing it must never transfer or release
    // a VIN-backed vehicle owned by the same member.
  } else {
    const trackerPreference = await prisma.userTrackerPreference.findUnique({
      where: { userId },
      select: {
        listingTrackerEnabled: true,
        priceTrackerEnabled: true,
      },
    });

    await prisma.garageItem.create({
      data: {
        userId,
        modelId,
        listingTrackerAlertsEnabled: trackerPreference?.listingTrackerEnabled ?? false,
        priceTrackerAlertsEnabled: trackerPreference?.priceTrackerEnabled ?? false,
        priceTrackerBaseline: trackerPreference?.priceTrackerEnabled
          ? await getCurrentLowestListingPrice(modelId)
          : null,
      },
    });
  }

  revalidatePath("/garage");
  revalidatePath("/make/[slug]/[modelSlug]", "page");
  return { ok: true, saved: !existing };
}

export async function toggleGarageAlert(itemId: string, alertType: GarageAlertType, enabled: boolean) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "unauthenticated" };
  }

  const alertInput = garageAlertInputSchema.parse({ itemId, alertType, enabled });
  const item = await prisma.garageItem.findFirst({
    where: {
      id: alertInput.itemId,
      userId: session.user.id as string,
    },
    select: {
      id: true,
      modelId: true,
      user: {
        select: {
          username: true,
        },
      },
      model: {
        select: {
          name: true,
          make: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  });

  if (!item) {
    return { ok: false, reason: "not_found" };
  }

  const data =
    alertInput.alertType === "price"
      ? {
          priceTrackerAlertsEnabled: alertInput.enabled,
          priceTrackerBaseline: alertInput.enabled ? await getCurrentLowestListingPrice(item.modelId) : null,
        }
      : {
          listingTrackerAlertsEnabled: alertInput.enabled,
        };

  await prisma.garageItem.update({
    where: { id: item.id },
    data,
  });

  revalidatePath("/garage");
  if (item.user.username) revalidatePath(`/garage/${item.user.username}`);

  return {
    ok: true,
    enabled: alertInput.enabled,
    alertType: alertInput.alertType,
    label: `${item.model.make.name} ${item.model.name}`,
  };
}

export async function removeClaimedVehicle(vehicleId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "unauthenticated" };
  }
  const userId = session.user.id;

  vehicleId = garageItemIdSchema.parse(vehicleId);
  const vehicle = await prisma.vehicle.findFirst({
    where: {
      id: vehicleId,
      ownerId: userId,
      status: "CLAIMED",
    },
    select: {
      id: true,
      owner: {
        select: {
          username: true,
        },
      },
    },
  });

  if (!vehicle) {
    return { ok: false, reason: "not_found" };
  }

  await prisma.$transaction(async (tx) => {
    const released = await tx.vehicle.updateMany({
      where: { id: vehicle.id, ownerId: userId, status: "CLAIMED" },
      data: { ownerId: null, status: "UNCLAIMED" },
    });
    if (released.count !== 1) throw new Error("Vehicle ownership changed. Refresh and try again.");
    await releaseVehicleOwnership(tx, {
      vehicleId: vehicle.id,
      ownerId: userId,
      reason: "OWNER_RELEASED",
    });
  });

  revalidatePath("/garage");
  if (vehicle.owner?.username) revalidatePath(`/garage/${vehicle.owner.username}`);

  return { ok: true };
}

export async function removeSavedGarageItem(itemId: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "unauthenticated" };
  }

  itemId = garageItemIdSchema.parse(itemId);
  const item = await prisma.garageItem.findFirst({
    where: {
      id: itemId,
      userId: session.user.id as string,
    },
    select: {
      id: true,
      user: {
        select: {
          username: true,
        },
      },
    },
  });

  if (!item) {
    return { ok: false, reason: "not_found" };
  }

  await prisma.garageItem.delete({
    where: { id: item.id },
  });

  revalidatePath("/garage");
  if (item.user.username) revalidatePath(`/garage/${item.user.username}`);

  return { ok: true };
}

async function getCurrentLowestListingPrice(modelId: string) {
  const listing = await prisma.listing.findFirst({
    where: {
      modelId,
      sellerId: { not: null },
      status: "ACTIVE",
      priceStatus: { not: "PRICE_INVALID" },
      OR: [{ askingPrice: { gt: 0 } }, { price: { gt: 0 } }],
    },
    orderBy: [{ askingPrice: "asc" }, { price: "asc" }],
    select: {
      askingPrice: true,
      price: true,
    },
  });

  return listing?.askingPrice || listing?.price || null;
}
