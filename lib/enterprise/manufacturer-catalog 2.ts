import type { MakerSiteConfig } from "@/lib/maker-sites/config";

export const ENTERPRISE_API_VERSION = "v1" as const;

type PublicMakerCatalog = {
  name: string;
  slug: string;
  logoUrl: string | null;
  region: string | null;
  models: Array<{
    name: string;
    slug: string;
    productionStartYear: number | null;
    productionEndYear: number | null;
    bodyStyle: string | null;
    category: string | null;
    images: Array<{ url: string; type: string | null }>;
  }>;
};

export function buildManufacturerCatalogV1(
  catalog: PublicMakerCatalog,
  config: MakerSiteConfig,
) {
  return {
    apiVersion: ENTERPRISE_API_VERSION,
    manufacturer: {
      name: catalog.name,
      slug: catalog.slug,
      region: catalog.region,
      logoUrl: catalog.logoUrl,
      hostname: config.hostname,
      accent: config.accent,
    },
    models: catalog.models.map((model) => ({
      name: model.name,
      slug: model.slug,
      production: {
        startYear: model.productionStartYear,
        endYear: model.productionEndYear,
      },
      bodyStyle: model.bodyStyle,
      category: model.category,
      heroImageUrl: model.images[0]?.url ?? null,
    })),
  };
}

export function enterprisePublicCacheHeaders() {
  return {
    "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    "X-SupercarDash-API-Version": ENTERPRISE_API_VERSION,
    Vary: "Accept-Encoding",
  };
}
