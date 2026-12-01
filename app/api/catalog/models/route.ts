import { NextRequest, NextResponse } from "next/server";
import { getCatalogMakeOptions, getCatalogMakeWithModels, getCatalogModelsByMakeIds, getCatalogVehicleModelDetails } from "@/lib/makes/catalog";
import { getMakerSiteConfig } from "@/lib/maker-sites/config";

const MAX_MAKES_PER_REQUEST = 100;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  if (searchParams.get("view") === "makes") {
    const makes = (await getCatalogMakeOptions()).map(({ id, name, slug }) => ({ id, name, slug }));
    return NextResponse.json({ makes }, { headers: cacheHeaders() });
  }
  const modelId = searchParams.get("modelId");
  if (modelId !== null) {
    if (!/^[a-z0-9_-]{1,80}$/i.test(modelId)) return NextResponse.json({ error: "Invalid model" }, { status: 400 });
    const model = await getCatalogVehicleModelDetails(modelId);
    return model ? NextResponse.json({ model }, { headers: cacheHeaders() }) : NextResponse.json({ error: "Model not found" }, { status: 404 });
  }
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
