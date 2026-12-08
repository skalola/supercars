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

export function getPublicVehicleRecommendationOffers(
  modelId: string,
  componentTypeIds: string[],
  categorySlugs: string[],
) {
  return readPublicVehicleRecommendationOffers(modelId, componentTypeIds, categorySlugs);
}
