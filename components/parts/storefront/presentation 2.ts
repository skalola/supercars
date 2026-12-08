import type { PartsCategoryRow } from "./types";

const SHOP_CATEGORY_ORDER = [
  "maintenance-service", "engine", "air-induction", "fuel-system", "cooling",
  "exhaust-emissions", "ecu-electronics", "transmission-drivetrain",
  "suspension-steering", "brakes", "wheels-tires", "body-exterior",
  "aerodynamics", "interior", "lighting", "accessories-care", "performance-packages",
];

export function isCleanBrandLogo(logoUrl: string | null, logoBackground: string, logoNeedsReview: boolean) {
  if (!logoUrl || logoNeedsReview) return false;
  if (logoUrl.startsWith("/parts/placeholders/brand/")) return false;
  return logoBackground === "TRANSPARENT";
}

export function getProductBadge(index: number) {
  if (index % 7 === 0) return "New";
  if (index % 5 === 0) return "Top Rated";
  if (index % 3 === 0) return "Hot";
  return "Featured";
}

export function sortShopCategories(categories: PartsCategoryRow[]) {
  return [...categories].sort((a, b) => {
    const aIndex = SHOP_CATEGORY_ORDER.indexOf(a.slug);
    const bIndex = SHOP_CATEGORY_ORDER.indexOf(b.slug);
    if (aIndex !== -1 || bIndex !== -1) {
      return (aIndex === -1 ? Number.MAX_SAFE_INTEGER : aIndex) - (bIndex === -1 ? Number.MAX_SAFE_INTEGER : bIndex);
    }
    return a.name.localeCompare(b.name);
  });
}
