import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const vin = request.nextUrl.searchParams.get("vin")?.trim().toUpperCase();
  if (!vin || !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) {
    return NextResponse.json({ error: "A valid VIN is required." }, { status: 400 });
  }

  const vehicle = await prisma.vehicle.findUnique({
    where: { vin },
    select: { ownerId: true, modelId: true, status: true, inventoryStatus: true },
  });
  if (!vehicle) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });

  const isAdmin = session.user.role === "ADMIN" && await isCurrentAdmin(session.user.id);
  const isOwner = (vehicle.ownerId === session.user.id && vehicle.status === "CLAIMED")
    || (isAdmin && vehicle.inventoryStatus === "ADMIN_TEST");
  const garageItem = await prisma.garageItem.findUnique({
    where: { userId_modelId: { userId: session.user.id, modelId: vehicle.modelId } },
    select: { id: true },
  });

  return NextResponse.json(
    { isOwner, isAdmin, saved: Boolean(garageItem) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
