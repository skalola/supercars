import { auth } from "@/auth";
import { getGarageCars } from "@/lib/parts/garage-cars";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const make = new URL(request.url).searchParams.get("make");
  if (make !== null && !/^[a-z0-9-]{1,80}$/.test(make)) {
    return NextResponse.json({ error: "Invalid make" }, { status: 400 });
  }
  return NextResponse.json(
    { garageCars: await getGarageCars(userId, make ?? undefined) },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
