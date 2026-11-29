import { getMarketSummary } from "@/lib/market-intelligence";
import {
  getPublicVehicleListings,
  getPublicVehicleMaintenanceRules,
  getPublicVehicleMetadataListing,
  getPublicVehiclePageRecord as readPublicVehiclePageRecord,
  getPublicVehicleRecommendationOffers as readPublicVehicleRecommendationOffers,
  getPublicVehicleRecommendedPartCandidates,
  type PublicVehiclePageRecord,
} from "@/modules/vehicle-workspace/infrastructure/public-vehicle-page-repository";
import type { WorkspaceView } from "../presentation/workspace-tabs";
import { workspaceQueryIncludes } from "./workspace-query-plan";

export function getPublicVehiclePageRecord(vin: string) {
  return readPublicVehiclePageRecord(vin);
}

export function getPublicVehicleMetadata(vehicleId: string) {
  return getPublicVehicleMetadataListing(vehicleId);
}

export async function getPublicVehiclePageSupportingData(
  vehicle: PublicVehiclePageRecord,
  installedCatalogPartIds: string[],
) {
  const [maintenanceRules, market, rawRecommendedParts, listings] = await Promise.all([
    getPublicVehicleMaintenanceRules(vehicle),
    getMarketSummary(vehicle.modelId),
    getPublicVehicleRecommendedPartCandidates(vehicle, installedCatalogPartIds),
    getPublicVehicleListings(vehicle.id),
  ]);
  return { maintenanceRules, market, rawRecommendedParts, listings };
}

export async function getPublicVehicleSelectedViewData(
  vehicle: PublicVehiclePageRecord,
  installedCatalogPartIds: string[],
  view: WorkspaceView,
) {
  const [maintenanceRules, market, rawRecommendedParts, listings] = await Promise.all([
    workspaceQueryIncludes("vehicle", view, "maintenance") ? getPublicVehicleMaintenanceRules(vehicle) : [],
    workspaceQueryIncludes("vehicle", view, "market") ? getMarketSummary(vehicle.modelId) : null,
    workspaceQueryIncludes("vehicle", view, "parts")
      ? getPublicVehicleRecommendedPartCandidates(vehicle, installedCatalogPartIds)
      : [],
    getPublicVehicleListings(vehicle.id),
  ]);
  return { maintenanceRules, market, rawRecommendedParts, listings };
}

export function getPublicVehicleRecommendationOffers(
  modelId: string,
  componentTypeIds: string[],
  categorySlugs: string[],
) {
  return readPublicVehicleRecommendationOffers(modelId, componentTypeIds, categorySlugs);
}
