import type { MakerSiteConfig } from "@/lib/maker-sites/config";
import { PUBLIC_ENTERPRISE_SCOPES } from "@/modules/enterprise/domain/access-scopes";
import { projectPublicModelCatalogItem } from "@/modules/vehicle-catalog/presentation/public-model-catalog";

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
    contract: {
      visibility: "PUBLIC" as const,
      scopes: PUBLIC_ENTERPRISE_SCOPES,
    },
    manufacturer: {
      name: catalog.name,
      slug: catalog.slug,
      region: catalog.region,
      logoUrl: catalog.logoUrl,
      hostname: config.hostname,
      accent: config.accent,
    },
    models: catalog.models.map(projectPublicModelCatalogItem),
  };
}

export function enterprisePublicCacheHeaders() {
  return {
    "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
    "X-SupercarDash-API-Version": ENTERPRISE_API_VERSION,
    Vary: "Accept-Encoding",
  };
}
