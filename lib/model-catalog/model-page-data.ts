import { Prisma } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getApplicableMaintenanceRules } from "@/lib/maintenance/applicability";

export const modelPageCatalogSelect = {
  id: true,
  makeId: true,
  name: true,
  slug: true,
  productionStartYear: true,
  productionEndYear: true,
  category: true,
  bodyStyle: true,
  productionCount: true,
  description: true,
  metadataStatus: true,
  metadataSource: true,
  metadataSourceUrl: true,
  make: {
    select: {
      name: true,
      slug: true,
      logoUrl: true,
    },
  },
  spec: {
    select: {
      engine: true,
      displacement: true,
      cylinders: true,
      horsepower: true,
      torque: true,
      transmission: true,
      drivetrain: true,
      topSpeed: true,
      zeroToSixty: true,
      weight: true,
    },
  },
  engineeringProfiles: {
    where: { scope: "MODEL_YEAR_REPRESENTATIVE" },
    select: {
      yearStart: true,
      engineDescription: true,
      displacementLiters: true,
      cylinders: true,
      fuelType: true,
      vehicleClass: true,
      aspiration: true,
      drivetrain: true,
      transmissionDescription: true,
      confidence: true,
      evidence: {
        select: {
          sourceName: true,
          sourceUrl: true,
          confidence: true,
        },
        take: 12,
      },
    },
    orderBy: { yearStart: "desc" },
    take: 1,
  },
  variants: {
    select: {
      id: true,
      name: true,
      productionStartYear: true,
      productionEndYear: true,
      productionCount: true,
      description: true,
    },
    orderBy: [{ productionStartYear: "asc" }, { name: "asc" }],
    take: 24,
  },
  images: {
    select: {
      id: true,
      url: true,
      type: true,
      source: true,
      sourceUrl: true,
      sourceName: true,
      attribution: true,
      attributionUrl: true,
      reviewStatus: true,
    },
    orderBy: [{ type: "asc" }, { createdAt: "asc" }],
    take: 12,
  },
} satisfies Prisma.ModelSelect;

const maintenanceRuleSelect = {
  id: true,
  scope: true,
  confidence: true,
  serviceName: true,
  description: true,
  intervalMiles: true,
  intervalMonths: true,
  priority: true,
} satisfies Prisma.MaintenanceRuleSelect;

export const getModelPageCatalogData = unstable_cache(
  async (makeSlug: string, modelSlug: string) => {
    const model = await prisma.model.findFirst({
      where: {
        slug: modelSlug,
        make: { slug: makeSlug },
      },
      select: modelPageCatalogSelect,
    });

    if (!model) return null;

    const maintenanceRules = await getApplicableMaintenanceRules(prisma, {
      makeId: model.makeId,
      modelId: model.id,
    }, maintenanceRuleSelect, 6);

    return { model, maintenanceRules };
  },
  ["model-page-catalog-data-v4"],
  { revalidate: 86_400, tags: ["make-model-catalog", "model-page-catalog"] },
);

export const getModelPageRecommendedOffers = unstable_cache(
  async (modelId: string) => prisma.partOfferContext.findMany({
    where: {
      active: true,
      fitmentConfidence: { in: ["EXACT_MATCH", "HIGH_CONFIDENCE"] },
      modelPartComponent: { modelId, active: true },
      offer: {
        provider: "EBAY",
        active: true,
        affiliateUrl: { not: null },
        availability: "AVAILABLE",
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    },
    select: {
      confidenceScore: true,
      modelPartComponent: {
        select: {
          id: true,
          componentType: {
            select: { name: true, category: { select: { name: true } } },
          },
        },
      },
      offer: {
        select: {
          id: true,
          title: true,
          imageUrl: true,
          priceCents: true,
          brandName: true,
        },
      },
    },
    orderBy: [{ confidenceScore: "desc" }, { offer: { priceCents: "asc" } }],
    take: 16,
  }),
  ["model-page-recommended-offers-v1"],
  { revalidate: 3_600, tags: ["parts-catalog", "part-offers"] },
);

export type ModelPageCatalogData = NonNullable<Awaited<ReturnType<typeof getModelPageCatalogData>>>;
