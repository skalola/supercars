import { getMarketSummary } from "@/lib/market-intelligence";
import {
  getModelPageCatalogData,
  getModelPageRecommendedOffers,
} from "@/lib/model-catalog/model-page-data";
import { publicMakeExists as readPublicMakeExists } from "@/modules/vehicle-workspace/infrastructure/public-model-page-repository";
import type { WorkspaceView } from "../presentation/workspace-tabs";
import { workspaceQueryIncludes } from "./workspace-query-plan";

export async function getPublicModelPageRecord(makeSlug: string, modelSlug: string) {
  return getModelPageCatalogData(makeSlug, modelSlug);
}

export async function getPublicModelPageSupportingData(modelId: string) {
  const [market, recommendedOfferContexts] = await Promise.all([
    getMarketSummary(modelId),
    getModelPageRecommendedOffers(modelId),
  ]);
  return { market, recommendedOfferContexts };
}

export async function getPublicModelSelectedViewData(modelId: string, view: WorkspaceView) {
  const [market, recommendedOfferContexts] = await Promise.all([
    workspaceQueryIncludes("model", view, "market") ? getMarketSummary(modelId) : null,
    workspaceQueryIncludes("model", view, "parts") ? getModelPageRecommendedOffers(modelId) : [],
  ]);
  return { market, recommendedOfferContexts };
}

export async function publicMakeExists(slug: string) {
  return readPublicMakeExists(slug);
}
