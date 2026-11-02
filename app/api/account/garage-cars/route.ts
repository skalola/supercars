import { auth } from "@/auth";
import { getGarageCars } from "@/lib/parts/garage-cars";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  return NextResponse.json(
    { garageCars: await getGarageCars(userId) },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
