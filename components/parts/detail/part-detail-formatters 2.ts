import type { PartDetailFitmentOption } from "../PartDetailBuildActions";
import type { PartDetailGalleryImage } from "../PartDetailGallery";
import type { PublicPartDetail, RelatedPart } from "@/modules/parts-catalog/application/public-part-detail-query";

export type FitmentRow = { label: string; detail: string };
export type RelatedContext = { categoryId: string; brandId: string; makeIds: string[]; modelIds: string[] };

export function buildPartGalleryImages(part: PublicPartDetail): PartDetailGalleryImage[] {
  return [
    ...(part.imageUrl ? [{
      id: "product-primary",
      src: part.imageUrl,
      alt: part.name,
      label: `${part.name} product image`,
      tone: "product" as const,
    }] : []),
    ...(part.brand.logoUrl ? [{
      id: "brand-mark",
      src: part.brand.logoUrl,
      alt: `${part.brand.name} logo`,
      label: `${part.brand.name} brand mark`,
      tone: "brand" as const,
    }] : []),
  ];
}

export function getFitmentOptions(compatibility: PublicPartDetail["compatibility"]): PartDetailFitmentOption[] {
  const seen = new Set<string>();
  return compatibility
    .map((fitment) => {
      const formatted = formatPartCompatibility(fitment);
      return {
        makeId: fitment.makeId,
        makeName: fitment.make?.name ?? null,
        modelId: fitment.modelId,
        modelName: fitment.model?.name ?? null,
        detail: formatted.detail,
      };
    })
    .filter((fitment) => {
      const key = `${fitment.makeId || "all"}:${fitment.modelId || "all"}:${fitment.detail}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return Boolean(fitment.makeId || fitment.modelId);
    });
}

export function formatPartCompatibility(fitment: PublicPartDetail["compatibility"][number]): FitmentRow {
  const label = [fitment.make?.name, fitment.model?.name].filter(Boolean).join(" ") || "Universal";
  const detail = [formatPartYearRange(fitment.yearStart, fitment.yearEnd), fitment.trim, fitment.engine]
    .filter(Boolean)
    .join(" · ");
  return { label, detail: detail || "Fitment scope pending finer details" };
}

export function formatRelatedFitment(
  compatibility: RelatedPart["compatibility"],
  current: Pick<RelatedContext, "makeIds" | "modelIds">,
) {
  if (compatibility.length === 0) return "Universal / fitment review";
  const first =
    compatibility.find((fitment) => fitment.modelId && current.modelIds.includes(fitment.modelId)) ||
    compatibility.find((fitment) => fitment.makeId && current.makeIds.includes(fitment.makeId)) ||
    compatibility[0];
  const makeModel = first.modelId
    ? current.modelIds.includes(first.modelId) ? "Same model" : "Model fitment"
    : first.makeId
      ? current.makeIds.includes(first.makeId) ? "Same make" : "Make fitment"
      : "Universal";
  const years = formatPartYearRange(first.yearStart, first.yearEnd);
  const suffix = compatibility.length > 1 ? ` +${(compatibility.length - 1).toLocaleString()} more` : "";
  return [makeModel, years].filter(Boolean).join(" · ") + suffix;
}

export function getRecommendationLabel(part: RelatedPart, current: RelatedContext) {
  const makeIds = new Set(part.compatibility.map((fitment) => fitment.makeId).filter(isPresent));
  const modelIds = new Set(part.compatibility.map((fitment) => fitment.modelId).filter(isPresent));
  if (current.modelIds.some((modelId) => modelIds.has(modelId))) return "Same Model";
  if (current.makeIds.some((makeId) => makeIds.has(makeId))) return "Same Make";
  if (part.categoryId === current.categoryId) return "Same System";
  if (part.brandId === current.brandId) return "Same Brand";
  return "Recommended";
}

export function formatPartPrice(value: number | null) {
  if (value === null) return "Price pending";
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(value / 100);
}

export function formatOfferPrice(value: number | null, currency: string) {
  if (value === null) return "Price unavailable";
  return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(value / 100);
}

export function formatProvider(value: string) {
  return value === "EBAY" ? "eBay" : formatEnumLabel(value);
}

export function formatGain(value: number | null, unit: string) {
  return value === null ? "Not captured" : `+${value.toLocaleString()} ${unit}`;
}

export function formatEnumLabel(value: string | null) {
  if (!value) return "";
  return value.split("_").map((item) => item.charAt(0).toUpperCase() + item.slice(1).toLowerCase()).join(" ");
}

export function getInstallDots(value: string | null) {
  const normalized = value?.toLowerCase() || "";
  if (normalized.includes("easy") || normalized.includes("basic")) return 2;
  if (normalized.includes("moderate") || normalized.includes("medium")) return 3;
  if (normalized.includes("advanced") || normalized.includes("hard")) return 4;
  if (normalized.includes("pro") || normalized.includes("race")) return 5;
  return 3;
}

export function getInstallTimeLabel(value: string | null) {
  const normalized = value?.toLowerCase() || "";
  if (normalized.includes("diy")) return "DIY dependent";
  if (normalized.includes("shop")) return "Shop recommended";
  if (normalized.includes("pro")) return "Professional install";
  return "Not captured";
}

export function getTuningLabel(categorySlug: string) {
  if (["ecu-tuning", "forced-induction", "ecu-electronics", "performance-packages"].includes(categorySlug)) return "Recommended";
  if (["exhaust", "intake", "exhaust-emissions", "air-induction"].includes(categorySlug)) return "Verify";
  return "Not usually required";
}

export function getStatusTone(value: string | null) {
  if (value === "SOURCE_VERIFIED") return "is-verified";
  if (value === "ADMIN_TEST") return "is-test";
  return "is-review";
}

export function formatDate(value: Date | null) {
  if (!value) return "Not checked";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(value);
}

export function inferMaterial(part: Pick<PublicPartDetail, "name" | "description" | "notes">) {
  const text = `${part.name} ${part.description || ""} ${part.notes || ""}`.toLowerCase();
  if (text.includes("carbon")) return "Carbon fiber";
  if (text.includes("titanium")) return "Titanium";
  if (text.includes("aluminum") || text.includes("aluminium")) return "Aluminum";
  if (text.includes("stainless")) return "Stainless steel";
  return "Source pending";
}

function formatPartYearRange(start: number | null, end: number | null) {
  if (start && end) return start === end ? String(start) : `${start}-${end}`;
  if (start) return `${start}+`;
  if (end) return `Through ${end}`;
  return null;
}

export function unique(values: string[]) {
  return Array.from(new Set(values));
}

export function isPresent(value: string | null | undefined): value is string {
  return Boolean(value);
}
