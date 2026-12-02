import type { NextRequest } from "next/server";
import { lookupDiagnosticCodeEntries } from "@/lib/mechanic-assistant/code-catalog-data";
import { DIAGNOSTIC_CODE_PATTERN, MAX_DIAGNOSTIC_CODES } from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";

export function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.getAll("code");
  const rawMake = request.nextUrl.searchParams.get("make") ?? "";
  if (!requested.length || requested.length > MAX_DIAGNOSTIC_CODES || rawMake.length > 60 ||
    requested.some((code) => !DIAGNOSTIC_CODE_PATTERN.test(code)) || !/^[a-z0-9-]*$/.test(rawMake)) {
    return Response.json({ error: "Supply up to eight OBD-II codes and an optional make slug." }, { status: 400 });
  }
  const entries = lookupDiagnosticCodeEntries(requested, rawMake);
  return Response.json({ entries }, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
