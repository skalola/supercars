import { sortCatalogLabels } from "./catalog-order";

type ProductionYears = { productionStartYear: number | null; productionEndYear: number | null };
type Variant = ProductionYears & { id: string; name: string };
export type VehicleModelDetails = ProductionYears & { years: string | null; variants: Variant[] };

export function vehicleYearOptions(details: VehicleModelDetails, latestYear: number) {
  const years = new Set<number>();
  function addRange(start: number, end = start) {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1886 || end < start || start > latestYear) return;
    for (let year = start; year <= Math.min(end, latestYear); year++) years.add(year);
  }
  for (const item of [details, ...details.variants]) {
    if (item.productionStartYear !== null) addRange(item.productionStartYear, item.productionEndYear ?? item.productionStartYear);
    else if (item.productionEndYear !== null) addRange(item.productionEndYear);
  }
  const legacy = details.years?.trim().match(/^(\d{4})(?:\s*[-–—]\s*(\d{4}|present|current))?$/i);
  if (legacy) addRange(Number(legacy[1]), legacy[2] ? (/^\d{4}$/.test(legacy[2]) ? Number(legacy[2]) : latestYear) : Number(legacy[1]));
  const catalogBacked = years.size > 0;
  if (!catalogBacked) addRange(1886, latestYear);
  return { years: [...years].sort((a, b) => b - a), catalogBacked };
}

export function vehicleTrimOptions(variants: Variant[], year: number) {
  return sortCatalogLabels(variants.filter((variant) => variant.name.trim()
    && (variant.productionStartYear === null || year >= variant.productionStartYear)
    && (variant.productionEndYear === null || year <= variant.productionEndYear)));
}
