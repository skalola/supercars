import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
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

  const modelId = request.nextUrl.searchParams.get("modelId")?.trim();
  if (!modelId || modelId.length > 64) {
    return NextResponse.json({ error: "A valid model is required." }, { status: 400 });
  }

  const [garageItem, claimedVehicle] = await Promise.all([
    prisma.garageItem.findUnique({
      where: { userId_modelId: { userId: session.user.id, modelId } },
      select: { id: true },
    }),
    prisma.vehicle.findFirst({
      where: { modelId, ownerId: session.user.id, status: "CLAIMED" },
      select: { vin: true },
    }),
  ]);

  return NextResponse.json(
    { saved: Boolean(garageItem), claimedVin: claimedVehicle?.vin || null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
