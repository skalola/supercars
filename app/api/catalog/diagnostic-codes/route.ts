import type { NextRequest } from "next/server";
import genericData from "@/data/mechanic-codes/generic.json";
import manufacturerData from "@/data/mechanic-codes/manufacturer.json";
import {
  DIAGNOSTIC_CODE_PATTERN, MAX_DIAGNOSTIC_CODES, normalizeDiagnosticMake, type CatalogCodeEntry,
} from "@/modules/mechanic-intelligence/domain/diagnostic-catalog";

const generic: Readonly<Record<string, string>> = genericData;
const manufacturers: Readonly<Record<string, Readonly<Record<string, string>>>> = manufacturerData;

export function GET(request: NextRequest) {
  const requested = request.nextUrl.searchParams.getAll("code");
  const rawMake = request.nextUrl.searchParams.get("make") ?? "";
  if (!requested.length || requested.length > MAX_DIAGNOSTIC_CODES || rawMake.length > 60 ||
    requested.some((code) => !DIAGNOSTIC_CODE_PATTERN.test(code)) || !/^[a-z0-9-]*$/.test(rawMake)) {
    return Response.json({ error: "Supply up to eight OBD-II codes and an optional make slug." }, { status: 400 });
  }
  const make = normalizeDiagnosticMake(rawMake);
  const makeEntries = Object.hasOwn(manufacturers, make) ? manufacturers[make] : undefined;
  const entries: Record<string, CatalogCodeEntry> = {};
  for (const code of new Set(requested)) {
    const scopedTitle = makeEntries?.[code];
    if (scopedTitle && scopedTitle !== generic[code]) entries[code] = { title: scopedTitle, scope: "MAKE", make };
    else if (generic[code]) entries[code] = { title: generic[code], scope: "GENERIC" };
  }
  return Response.json({ entries }, {
    headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
  });
}
