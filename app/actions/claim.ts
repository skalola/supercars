"use server";

import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { enforceActionRateLimit } from "@/lib/security/action-rate-limit";
import { vinClaimSchema } from "@/lib/validation/transaction-inputs";
import { garageItemIdSchema } from "@/lib/validation/community-inputs";
import { recordVehicleClaim } from "@/lib/vehicles/ownership-service";
import { decodeVinWithNhtsa, type VinDecodeRecord } from "@/lib/vehicles/vin-decoder";
import { findCatalogModel, vehicleNamesMatch } from "@/lib/vehicles/vin-catalog";
import { projectVinVehicleData } from "@/lib/vehicles/vin-vehicle-data";

export async function claimVehicle(
  modelId: string,
  vin: string,
) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const userId = session.user.id;
  const parsedVin = vinClaimSchema.safeParse(vin);
  if (!parsedVin.success) throw new Error("Enter a valid 17-character VIN.");
  vin = parsedVin.data;
  modelId = garageItemIdSchema.parse(modelId);
  await enforceActionRateLimit({
    actorId: userId,
    action: "claim_vehicle",
    bucketKey: vin,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });

  try {
    const [decodedData, selectedModel] = await Promise.all([
      decodeVin(vin),
      prisma.model.findUnique({
        where: { id: modelId },
        select: { id: true, name: true, make: { select: { name: true } } },
      }),
    ]);
    if (!decodedData?.Make || !decodedData.Model || !selectedModel) {
      throw new Error("Could not verify this VIN against the selected model.");
    }

    const makeMatches = vehicleNamesMatch(decodedData.Make, selectedModel.make.name);
    const modelMatches = vehicleNamesMatch(decodedData.Model, selectedModel.name);
    if (!makeMatches || !modelMatches) {
      throw new Error("This VIN does not match the selected vehicle.");
    }

    const existingVehicle = await prisma.vehicle.findUnique({
      where: { vin },
      select: {
        year: true,
      },
    });
    await upsertClaimedVehicle({
      userId,
      modelId,
      vin,
      year: existingVehicle?.year ?? (Number(decodedData.ModelYear) || new Date().getFullYear()),
      decodedData,
    });
  } catch (e) {
    console.error("Claim error:", e);
    throw new Error("Could not process vehicle claim.");
  }

  redirect("/garage");
}

export async function claimVehicleByVin(vinInput: string) {
  const session = await auth();
  if (!session?.user?.id) {
    return { ok: false, reason: "unauthenticated", message: "Sign in to claim a vehicle." };
  }

  const parsedVin = vinClaimSchema.safeParse(vinInput);
  if (!parsedVin.success) {
    return { ok: false, reason: "invalid_vin", message: "Enter a valid 17-character VIN." };
  }
  const vin = parsedVin.data;
  await enforceActionRateLimit({
    actorId: session.user.id,
    action: "claim_vehicle",
    bucketKey: vin,
    limit: 5,
    windowMs: 60 * 60 * 1000,
  });

  const decodedData = await decodeVin(vin);
  if (!decodedData?.Make || !decodedData?.Model) {
    return { ok: false, reason: "decode_failed", message: "We could not decode this VIN." };
  }

  const existingVehicle = await prisma.vehicle.findUnique({
    where: { vin },
    select: {
      modelId: true,
      year: true,
    },
  });
  const model = existingVehicle ? null : await findCatalogModel(decodedData.Make, decodedData.Model);
  const modelId = existingVehicle?.modelId ?? model?.id;

  if (!modelId) {
    return {
      ok: false,
      reason: "model_not_found",
      message: `We decoded this as ${decodedData.Make} ${decodedData.Model}, but that model is not in the catalog yet.`,
    };
  }

  await upsertClaimedVehicle({
    userId: session.user.id as string,
    modelId,
    vin,
    year: existingVehicle?.year ?? (Number(decodedData.ModelYear) || new Date().getFullYear()),
    decodedData,
  });

  revalidatePath("/garage");
  return { ok: true, href: "/garage" };
}

async function decodeVin(vin: string): Promise<VinDecodeRecord | null> {
  const result = await decodeVinWithNhtsa(vin);
  return result.ok ? result.record : null;
}

async function upsertClaimedVehicle({
  userId,
  modelId,
  vin,
  year,
  decodedData,
}: {
  userId: string;
  modelId: string;
  vin: string;
  year: number;
  decodedData: Record<string, string | null | undefined>;
}) {
  const vehicleData = {
    ownerId: userId,
    status: "CLAIMED",
    modelId,
    year,
    ...projectVinVehicleData(decodedData),
  };

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.vehicle.updateMany({
      where: { vin, OR: [{ ownerId: null }, { ownerId: userId }] },
      data: vehicleData,
    });
    if (result.count === 0) return false;
    const vehicle = await tx.vehicle.findUnique({ where: { vin }, select: { id: true } });
    if (!vehicle) throw new Error("Vehicle claim changed during processing.");
    await recordVehicleClaim(tx, { vehicleId: vehicle.id, ownerId: userId });
    return true;
  });
  if (updated) return;

  try {
    await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.create({ data: { vin, ...vehicleData }, select: { id: true } });
      await recordVehicleClaim(tx, { vehicleId: vehicle.id, ownerId: userId });
    });
    return;
  } catch (error) {
    if (!isUniqueConstraintError(error)) throw error;
  }

  const retried = await prisma.$transaction(async (tx) => {
    const result = await tx.vehicle.updateMany({
      where: { vin, OR: [{ ownerId: null }, { ownerId: userId }] },
      data: vehicleData,
    });
    if (result.count === 0) return false;
    const vehicle = await tx.vehicle.findUnique({ where: { vin }, select: { id: true } });
    if (!vehicle) return false;
    await recordVehicleClaim(tx, { vehicleId: vehicle.id, ownerId: userId });
    return true;
  });
  if (!retried) {
    throw new Error("This vehicle is already claimed by another owner.");
  }
}

function isUniqueConstraintError(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "P2002");
}
