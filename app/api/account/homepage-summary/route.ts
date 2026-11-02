import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getHomepageSummary } from "@/lib/garage/homepage-summary";

export const runtime = "nodejs";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  return NextResponse.json(
    await getHomepageSummary(session.user),
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
