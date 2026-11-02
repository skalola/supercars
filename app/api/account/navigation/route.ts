import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getSessionNavigationContext } from "@/lib/auth/session-context";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  return NextResponse.json(
    getSessionNavigationContext(session),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
