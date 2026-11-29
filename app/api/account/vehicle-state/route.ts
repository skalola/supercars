import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPrivateVehicleState } from "@/modules/vehicle-workspace/application/private-vehicle-state-query";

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

  const state = await getPrivateVehicleState(vin, {
    userId: session.user.id,
    sessionRole: session.user.role,
  });
  if (!state) return NextResponse.json({ error: "Vehicle not found." }, { status: 404 });

  return NextResponse.json(
    state,
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
