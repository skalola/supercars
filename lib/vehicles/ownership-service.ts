import type { Prisma } from "@prisma/client";

const PENDING_FULFILLMENT_STATUSES = ["DRAFT", "READY_TO_SEND", "SENT", "VIEWED"];
const UNSETTLED_PAYMENT_STATUSES = ["NOT_REQUIRED", "PAYMENT_REQUIRED", "AUTHORIZATION_PENDING", "FAILED", "CANCELLED"];

export async function recordVehicleClaim(
  tx: Prisma.TransactionClient,
  input: { vehicleId: string; ownerId: string; startedAt?: Date },
) {
  const startedAt = input.startedAt ?? new Date();
  await tx.vehicleOwnership.updateMany({
    where: { vehicleId: input.vehicleId, endedAt: null, ownerId: { not: input.ownerId } },
    data: { endedAt: startedAt, endReason: "TRANSFERRED" },
  });
  const existing = await tx.vehicleOwnership.findFirst({
    where: { vehicleId: input.vehicleId, ownerId: input.ownerId, endedAt: null },
    select: { id: true },
  });
  if (!existing) {
    await tx.vehicleOwnership.create({
      data: { vehicleId: input.vehicleId, ownerId: input.ownerId, startedAt },
    });
  }
}

export async function releaseVehicleOwnership(
  tx: Prisma.TransactionClient,
  input: { vehicleId: string; ownerId: string; reason: "OWNER_RELEASED" | "GARAGE_REMOVED" | "TRANSFERRED" },
) {
  await tx.vehicleOwnership.updateMany({
    where: { vehicleId: input.vehicleId, ownerId: input.ownerId, endedAt: null },
    data: { endedAt: new Date(), endReason: input.reason },
  });

  const activeListings = await tx.listing.findMany({
    where: { vehicleId: input.vehicleId, sellerId: input.ownerId, status: "ACTIVE" },
    select: { id: true },
  });
  const listingIds = activeListings.map((listing) => listing.id);
  if (listingIds.length > 0) {
    await tx.listing.updateMany({
      where: { id: { in: listingIds }, status: "ACTIVE" },
      data: { status: "REMOVED" },
    });
    await tx.purchase.updateMany({
      where: { listingId: { in: listingIds }, status: "PENDING" },
      data: { status: "CANCELLED" },
    });
  }

  await tx.fulfillmentRequest.updateMany({
    where: {
      vehicleId: input.vehicleId,
      status: { in: PENDING_FULFILLMENT_STATUSES },
      paymentStatus: { in: UNSETTLED_PAYMENT_STATUSES },
    },
    data: {
      status: "CANCELLED",
      paymentStatus: "CANCELLED",
      cancellationReason: "Vehicle ownership changed before fulfillment completed.",
      cancelledByActor: "SYSTEM",
    },
  });
}
