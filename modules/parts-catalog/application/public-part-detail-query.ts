import { auditPerformancePartTrust } from "@/lib/parts/trust";
import { unstable_cache } from "next/cache";
import {
  findPublicPartDetail,
  findRelatedParts,
  type RelatedPart,
} from "../infrastructure/part-detail-repository";

export type { PublicPartDetail, RelatedPart } from "../infrastructure/part-detail-repository";

export const getPublicPartDetail = unstable_cache(
  findPublicPartDetail,
  ["public-part-detail-v2"],
  { revalidate: 60 * 60, tags: ["parts-catalog"] },
);

export const getRelatedParts = unstable_cache(
  async (partId: string, categoryId: string, brandId: string, makeIds: string[], modelIds: string[]) => {
    const parts = await findRelatedParts(partId, categoryId, brandId, makeIds, modelIds);
    return parts
      .map((part) => ({
        ...part,
        compatibility: [...part.compatibility].sort(compareRelatedFitments),
      }))
      .filter((part) => auditPerformancePartTrust(part).publicEligible)
      .map((part) => ({ part, score: scoreRelatedPart(part, { categoryId, brandId, makeIds, modelIds }) }))
      .sort((left, right) => right.score - left.score || left.part.name.localeCompare(right.part.name))
      .map(({ part }) => part)
      .slice(0, 5);
  },
  ["public-related-parts-v2"],
  { revalidate: 60 * 60, tags: ["parts-catalog"] },
);

function compareRelatedFitments(
  left: RelatedPart["compatibility"][number],
  right: RelatedPart["compatibility"][number],
) {
  return (
    (left.makeId || "").localeCompare(right.makeId || "") ||
    (left.modelId || "").localeCompare(right.modelId || "") ||
    (left.yearStart ?? 0) - (right.yearStart ?? 0) ||
    (left.yearEnd ?? 0) - (right.yearEnd ?? 0)
  );
}

function scoreRelatedPart(
  part: RelatedPart,
  current: { categoryId: string; brandId: string; makeIds: string[]; modelIds: string[] },
) {
  const partMakeIds = new Set(part.compatibility.map((fitment) => fitment.makeId).filter(isPresent));
  const partModelIds = new Set(part.compatibility.map((fitment) => fitment.modelId).filter(isPresent));
  return [
    current.modelIds.some((modelId) => partModelIds.has(modelId)) ? 80 : 0,
    current.makeIds.some((makeId) => partMakeIds.has(makeId)) ? 45 : 0,
    part.categoryId === current.categoryId ? 32 : 0,
    part.brandId === current.brandId ? 22 : 0,
    part.estimatedHpGain !== null || part.estimatedTorqueGain !== null ? 8 : 0,
    part.retailPriceCents !== null ? 5 : 0,
  ].reduce((sum, value) => sum + value, 0);
}

function isPresent(value: string | null | undefined): value is string {
  return Boolean(value);
}
