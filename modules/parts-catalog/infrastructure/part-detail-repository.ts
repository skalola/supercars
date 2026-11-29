import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

const partDetailSelect = {
  id: true,
  categoryId: true,
  brandId: true,
  name: true,
  slug: true,
  partNumber: true,
  oemPartNumber: true,
  componentType: true,
  description: true,
  imageUrl: true,
  sourceUrl: true,
  sourceName: true,
  sourceCatalog: true,
  sourceCategory: true,
  diagramReference: true,
  sourceConfidence: true,
  status: true,
  retailPriceCents: true,
  retailerName: true,
  affiliateUrl: true,
  trackingStatus: true,
  lastCheckedAt: true,
  estimatedHpGain: true,
  estimatedTorqueGain: true,
  gainBasis: true,
  installComplexity: true,
  notes: true,
  category: { select: { name: true, slug: true } },
  catalogNode: { select: { name: true } },
  brand: { select: { name: true, slug: true, logoUrl: true } },
  affiliatePartner: { select: { name: true, active: true, status: true } },
  compatibility: {
    select: {
      makeId: true,
      modelId: true,
      yearStart: true,
      yearEnd: true,
      trim: true,
      engine: true,
      make: { select: { name: true } },
      model: { select: { name: true } },
    },
    orderBy: [{ make: { name: "asc" } }, { model: { name: "asc" } }, { yearStart: "asc" }],
    take: 100,
  },
  offers: {
    where: { active: true },
    select: {
      id: true,
      provider: true,
      title: true,
      priceCents: true,
      currency: true,
      condition: true,
      sellerName: true,
      sellerFeedbackPercentage: true,
      sellerQualityScore: true,
      imageUrl: true,
      affiliateUrl: true,
      oemMatchType: true,
      genuineOemStatus: true,
      compatibilityStatus: true,
      fitmentConfidence: true,
      confidenceScore: true,
      shippingCostCents: true,
      shippingCurrency: true,
      expiresAt: true,
      lastCheckedAt: true,
    },
    orderBy: [{ confidenceScore: "desc" }, { priceCents: "asc" }],
    take: 12,
  },
} satisfies Prisma.PerformancePartSelect;

const relatedPartSelect = {
  id: true,
  categoryId: true,
  brandId: true,
  name: true,
  slug: true,
  imageUrl: true,
  sourceUrl: true,
  sourceConfidence: true,
  status: true,
  retailPriceCents: true,
  estimatedHpGain: true,
  estimatedTorqueGain: true,
  category: { select: { name: true } },
  brand: { select: { name: true, slug: true } },
  compatibility: {
    select: { makeId: true, modelId: true, yearStart: true, yearEnd: true },
    take: 24,
  },
} satisfies Prisma.PerformancePartSelect;

export type PublicPartDetail = Prisma.PerformancePartGetPayload<{ select: typeof partDetailSelect }>;
export type RelatedPart = Prisma.PerformancePartGetPayload<{ select: typeof relatedPartSelect }>;

export function findPublicPartDetail(brandSlug: string, partSlug: string) {
  return prisma.performancePart.findFirst({
    where: {
      slug: partSlug,
      brand: { slug: brandSlug },
      status: "ACTIVE",
      sourceUrl: { not: null },
      sourceConfidence: "SOURCE_VERIFIED",
      imageUrl: { not: null },
      compatibility: { some: { OR: [{ makeId: { not: null } }, { modelId: { not: null } }] } },
    },
    select: partDetailSelect,
  });
}

export function findRelatedParts(
  partId: string,
  categoryId: string,
  brandId: string,
  makeIds: string[],
  modelIds: string[],
) {
  const relatedConditions = [
    { categoryId },
    { brandId },
    ...(makeIds.length > 0 ? [{ compatibility: { some: { makeId: { in: makeIds } } } }] : []),
    ...(modelIds.length > 0 ? [{ compatibility: { some: { modelId: { in: modelIds } } } }] : []),
  ];

  return prisma.performancePart.findMany({
    where: {
      id: { not: partId },
      status: "ACTIVE",
      AND: [
        { OR: relatedConditions },
        ...(makeIds.length > 0 || modelIds.length > 0 ? [{
          compatibility: {
            some: {
              OR: [
                ...(makeIds.length > 0 ? [{ makeId: { in: makeIds } }] : []),
                ...(modelIds.length > 0 ? [{ modelId: { in: modelIds } }] : []),
              ],
            },
          },
        }] : []),
      ],
    },
    select: relatedPartSelect,
    orderBy: [{ category: { displayOrder: "asc" } }, { brand: { name: "asc" } }, { name: "asc" }],
    take: 20,
  });
}
