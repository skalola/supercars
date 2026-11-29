import { NextRequest, NextResponse } from "next/server";
import { getCatalogMakeWithModels, getCatalogModelsByMakeIds } from "@/lib/makes/catalog";
import { getMakerSiteConfig } from "@/lib/maker-sites/config";

const MAX_MAKES_PER_REQUEST = 100;

export async function GET(request: NextRequest) {
  const makeSlug = request.nextUrl.searchParams.get("makeSlug")?.trim().toLowerCase() || "";
  if (makeSlug) {
    if (!getMakerSiteConfig(makeSlug)) {
      return NextResponse.json({ models: [] }, { headers: cacheHeaders() });
    }
    const make = await getCatalogMakeWithModels(makeSlug);
    return NextResponse.json({ models: make?.models ?? [] }, { headers: cacheHeaders() });
  }

  const makeIds = Array.from(new Set(
    request.nextUrl.searchParams
      .getAll("makeId")
      .map((value) => value.trim())
      .filter(Boolean),
  )).slice(0, MAX_MAKES_PER_REQUEST);

  if (makeIds.length === 0) {
    return NextResponse.json({ models: [] }, { headers: cacheHeaders() });
  }

  const models = await getCatalogModelsByMakeIds(makeIds.sort());
  return NextResponse.json({ models }, { headers: cacheHeaders() });
}

function cacheHeaders() {
  return {
    "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
  };
}
