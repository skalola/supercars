import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { isCurrentAdmin } from "@/lib/auth/current-user";
import { getSessionNavigationContext } from "@/lib/auth/session-context";

export const runtime = "nodejs";

// The wrapper forwards Auth.js's refreshed Set-Cookie to the browser. Calling
// auth() and rebuilding the response here silently drops session renewal.
export const GET = auth(async (request) => {
  const user = request.auth?.user;
  const isAdmin = user?.role === "ADMIN" && await isCurrentAdmin(user.id).catch(() => false);
  return NextResponse.json(
    getSessionNavigationContext(request.auth, isAdmin),
    { headers: { "Cache-Control": "private, no-store" } },
  );
});
