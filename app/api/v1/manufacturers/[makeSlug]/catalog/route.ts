import { NextResponse } from "next/server";
import {
  buildManufacturerCatalogV1,
  enterprisePublicCacheHeaders,
} from "@/lib/enterprise/manufacturer-catalog";
import { getMakerSiteCatalog } from "@/lib/maker-sites/catalog";
import { getMakerSiteConfig } from "@/lib/maker-sites/config";

export async function GET(
  _request: Request,
  context: RouteContext<"/api/v1/manufacturers/[makeSlug]/catalog">,
) {
  const { makeSlug } = await context.params;
  const config = getMakerSiteConfig(makeSlug);
  if (!config?.enabled) {
    return NextResponse.json(
      { error: { code: "MANUFACTURER_NOT_FOUND", message: "Manufacturer catalog not found." } },
      { status: 404, headers: enterprisePublicCacheHeaders() },
    );
  }

  const catalog = await getMakerSiteCatalog(config.slug);
  if (!catalog) {
    return NextResponse.json(
      { error: { code: "MANUFACTURER_NOT_FOUND", message: "Manufacturer catalog not found." } },
      { status: 404, headers: enterprisePublicCacheHeaders() },
    );
  }

  return NextResponse.json(
    buildManufacturerCatalogV1(catalog, config),
    { headers: enterprisePublicCacheHeaders() },
  );
}
