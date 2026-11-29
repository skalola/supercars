import { Prisma } from "@prisma/client";
import type {
  PartsBrandRow,
  PartsCategoryRow,
  PartsStorePartRow,
} from "@/components/parts/PartsStoreExplorer";
import { getPartDetailPath } from "@/lib/parts/routes";
import { getCatalogNodePlaceholderUrl } from "@/lib/parts/visual-placeholders";
import { sortCatalogLabels } from "@/lib/makes/catalog-order";
import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";

export const PARTS_STORE_PAGE_SIZE = 24;

export type PartsStoreFilters = {
  categoryId?: string;
  brandId?: string;
  makeId?: string;
  modelId?: string;
  search?: string;
  page?: number;
};

export type PartsStorePage = {
  parts: PartsStorePartRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  categoryCounts: Record<string, number>;
  brandCounts: Record<string, number>;
};

export type PartsStoreSummary = {
  categoryCounts: Record<string, number>;
};

export const publicPartsWhere = {
  status: "ACTIVE",
  sourceUrl: { not: null },
  sourceConfidence: "SOURCE_VERIFIED",
  imageUrl: { not: null },
  compatibility: {
    some: {
      OR: [{ makeId: { not: null } }, { modelId: { not: null } }],
    },
  },
} satisfies Prisma.PerformancePartWhereInput;

const storePartSelect = {
  id: true,
  name: true,
  slug: true,
  partNumber: true,
  description: true,
  imageUrl: true,
  retailPriceCents: true,
  estimatedHpGain: true,
  estimatedTorqueGain: true,
  categoryId: true,
  brandId: true,
  category: { select: { name: true } },
  brand: {
    select: {
      name: true,
      slug: true,
      logoUrl: true,
      logoBackground: true,
      logoNeedsReview: true,
    },
  },
  offers: {
    where: { active: true, affiliateUrl: { not: null } },
    select: {
      provider: true,
      priceCents: true,
      currency: true,
      expiresAt: true,
    },
    orderBy: [{ confidenceScore: "desc" }, { priceCents: "asc" }],
    take: 3,
  },
} satisfies Prisma.PerformancePartSelect;

type StorePart = Prisma.PerformancePartGetPayload<{ select: typeof storePartSelect }>;
type StoreCompatibilitySummary = {
  partId: string;
  yearStart: number | null;
  yearEnd: number | null;
  makeName: string | null;
  modelName: string | null;
  fitmentCount: number;
};

type StoreFitmentOption = {
  makeId: string | null;
  makeName: string | null;
  makeSlug: string | null;
  modelId: string | null;
  modelName: string | null;
  modelMakeId: string | null;
  modelSlug: string | null;
  productionStartYear: number | null;
  productionEndYear: number | null;
};

export async function getPublicPartsStoreShell() {
  const [categories, brands, fitments] = await Promise.all([
    prisma.partCategory.findMany({
      where: { active: true },
      select: { id: true, name: true, slug: true },
      orderBy: [{ displayOrder: "asc" }, { name: "asc" }],
    }),
    prisma.partBrand.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        logoBackground: true,
        logoNeedsReview: true,
      },
      orderBy: { name: "asc" },
    }),
    getPublicFitmentOptions(),
  ]);

  const categoryRows: PartsCategoryRow[] = categories.map((category) => ({
    ...category,
    iconUrl: getCatalogNodePlaceholderUrl(category.slug, category.slug),
    partCount: 0,
  }));
  const brandRows: PartsBrandRow[] = brands.map((brand) => ({ ...brand, partCount: 0 }));
  const makeMap = new Map<string, { id: string; name: string; slug: string }>();
  const modelMap = new Map<string, { id: string; name: string; makeId: string; slug: string; productionStartYear: number | null; productionEndYear: number | null; partsEngineEnabled: boolean }>();

  for (const fitment of fitments) {
    const effectiveMakeId = fitment.makeId ?? fitment.modelMakeId;
    if (effectiveMakeId && fitment.makeName && fitment.makeSlug) {
      makeMap.set(effectiveMakeId, { id: effectiveMakeId, name: fitment.makeName, slug: fitment.makeSlug });
    }
    if (fitment.modelId && fitment.modelName && fitment.modelMakeId && fitment.modelSlug) {
      modelMap.set(fitment.modelId, {
        id: fitment.modelId,
        name: fitment.modelName,
        makeId: fitment.modelMakeId,
        slug: fitment.modelSlug,
        productionStartYear: fitment.productionStartYear,
        productionEndYear: fitment.productionEndYear,
        partsEngineEnabled: true,
      });
    }
  }

  return {
    categoryRows,
    brandRows,
    fitmentMakes: sortCatalogLabels([...makeMap.values()]),
    fitmentModels: sortCatalogLabels([...modelMap.values()]),
  };
}

export async function queryPublicPartsStore(filters: PartsStoreFilters): Promise<PartsStorePage> {
  return queryPublicPartsStoreWithOptions(filters, { includeBrandCounts: true });
}

export async function queryPublicPartsStoreWithOptions(
  filters: PartsStoreFilters,
  options: { includeBrandCounts: boolean },
): Promise<PartsStorePage> {
  const normalized = normalizePartsStoreFilters(filters);
  if (!normalized.search && isCacheablePartsFilter(normalized)) {
    return queryPublicPartsStoreCached(
      normalized.categoryId || "",
      normalized.brandId || "",
      normalized.makeId || "",
      normalized.modelId || "",
      normalized.page || 1,
      options.includeBrandCounts,
    );
  }

  return queryPublicPartsStoreUncached(normalized, options);
}

const queryPublicPartsStoreCached = unstable_cache(
  (
    categoryId: string,
    brandId: string,
    makeId: string,
    modelId: string,
    page: number,
    includeBrandCounts: boolean,
  ) => queryPublicPartsStoreUncached({
    categoryId: categoryId || undefined,
    brandId: brandId || undefined,
    makeId: makeId || undefined,
    modelId: modelId || undefined,
    page,
  }, { includeBrandCounts }),
  ["public-parts-store-page-v3"],
  { revalidate: 60 * 60, tags: ["parts-catalog"] },
);

async function queryPublicPartsStoreUncached(
  filters: PartsStoreFilters,
  options: { includeBrandCounts: boolean },
): Promise<PartsStorePage> {
  const page = Math.max(1, Math.floor(filters.page || 1));
  const categoryWhere = buildPartsWhere({ ...filters, brandId: undefined });
  const resultWhere = buildPartsWhere(filters);

  const [partRows, brandCounts] = await Promise.all([
    prisma.performancePart.findMany({
      where: resultWhere,
      select: storePartSelect,
      orderBy: [
        { category: { displayOrder: "asc" } },
        { brand: { name: "asc" } },
        { name: "asc" },
      ],
      skip: (page - 1) * PARTS_STORE_PAGE_SIZE,
      take: PARTS_STORE_PAGE_SIZE + 1,
    }),
    options.includeBrandCounts
      ? prisma.performancePart.groupBy({
          by: ["brandId"],
          where: categoryWhere,
          _count: { id: true },
        })
      : Promise.resolve([]),
  ]);

  const hasMore = partRows.length > PARTS_STORE_PAGE_SIZE;
  const parts = hasMore ? partRows.slice(0, PARTS_STORE_PAGE_SIZE) : partRows;

  const compatibility = await getCompatibilitySummaries(parts.map((part) => part.id), filters);
  const compatibilityByPartId = new Map(compatibility.map((row) => [row.partId, row]));

  const observedTotal = (page - 1) * PARTS_STORE_PAGE_SIZE + parts.length + (hasMore ? 1 : 0);
  return {
    parts: parts.map((part) => mapStorePartRow(part, compatibilityByPartId.get(part.id) ?? null)),
    total: observedTotal,
    page,
    pageSize: PARTS_STORE_PAGE_SIZE,
    totalPages: hasMore ? page + 1 : page,
    hasMore,
    categoryCounts: {},
    brandCounts: Object.fromEntries(brandCounts.map((row) => [row.brandId, row._count.id])),
  };
}

export async function queryPublicPartsStoreSummary(
  filters: Pick<PartsStoreFilters, "makeId" | "modelId">,
): Promise<PartsStoreSummary> {
  const normalized = normalizePartsStoreFilters(filters);
  if (isCacheablePartsFilter(normalized)) {
    return queryPublicPartsStoreSummaryCached(normalized.makeId || "", normalized.modelId || "");
  }
  return queryPublicPartsStoreSummaryUncached(normalized);
}

const queryPublicPartsStoreSummaryCached = unstable_cache(
  (makeId: string, modelId: string) => queryPublicPartsStoreSummaryUncached({
    makeId: makeId || undefined,
    modelId: modelId || undefined,
  }),
  ["public-parts-store-summary-v1"],
  { revalidate: 60 * 60, tags: ["parts-catalog"] },
);

async function queryPublicPartsStoreSummaryUncached(
  filters: Pick<PartsStoreFilters, "makeId" | "modelId">,
): Promise<PartsStoreSummary> {
  const counts = await prisma.performancePart.groupBy({
    by: ["categoryId"],
    where: buildPartsWhere(filters),
    _count: { id: true },
  });
  return {
    categoryCounts: Object.fromEntries(counts.map((row) => [row.categoryId, row._count.id])),
  };
}

function normalizePartsStoreFilters(filters: PartsStoreFilters): PartsStoreFilters {
  return {
    categoryId: filters.categoryId?.trim() || undefined,
    brandId: filters.brandId?.trim() || undefined,
    makeId: filters.makeId?.trim() || undefined,
    modelId: filters.modelId?.trim() || undefined,
    search: filters.search?.trim().slice(0, 80) || undefined,
    page: Math.min(100, Math.max(1, Math.floor(filters.page || 1))),
  };
}

function isCacheablePartsFilter(filters: PartsStoreFilters) {
  return [filters.categoryId, filters.brandId, filters.makeId, filters.modelId]
    .filter((value): value is string => Boolean(value))
    .every((value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value));
}

function buildPartsWhere(filters: PartsStoreFilters): Prisma.PerformancePartWhereInput {
  const search = filters.search?.trim().slice(0, 80);
  const fitment = filters.modelId
    ? {
        some: {
          OR: [
            { modelId: filters.modelId },
            ...(filters.makeId ? [{ modelId: null, makeId: filters.makeId }] : []),
          ],
        },
      }
    : filters.makeId
      ? { some: { makeId: filters.makeId } }
      : undefined;

  return {
    AND: [
      publicPartsWhere,
      filters.categoryId ? { categoryId: filters.categoryId } : {},
      filters.brandId ? { brandId: filters.brandId } : {},
      fitment ? { compatibility: fitment } : {},
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { partNumber: { contains: search, mode: "insensitive" } },
              { description: { contains: search, mode: "insensitive" } },
              { brand: { name: { contains: search, mode: "insensitive" } } },
              { category: { name: { contains: search, mode: "insensitive" } } },
              { compatibility: { some: { make: { name: { contains: search, mode: "insensitive" } } } } },
              { compatibility: { some: { model: { name: { contains: search, mode: "insensitive" } } } } },
            ],
          }
        : {},
    ],
  };
}

async function getCompatibilitySummaries(partIds: string[], filters: PartsStoreFilters) {
  if (partIds.length === 0) return [];
  const preferredFitmentOrder = filters.modelId
    ? Prisma.sql`CASE WHEN compatibility."modelId" = ${filters.modelId} THEN 0 ELSE 1 END,`
    : filters.makeId
      ? Prisma.sql`CASE WHEN COALESCE(compatibility."makeId", model."makeId") = ${filters.makeId} THEN 0 ELSE 1 END,`
      : Prisma.empty;

  return prisma.$queryRaw<StoreCompatibilitySummary[]>(Prisma.sql`
    WITH ranked_fitments AS (
      SELECT
        compatibility."partId" AS "partId",
        compatibility."yearStart" AS "yearStart",
        compatibility."yearEnd" AS "yearEnd",
        make.name AS "makeName",
        model.name AS "modelName",
        COUNT(*) OVER (PARTITION BY compatibility."partId")::int AS "fitmentCount",
        ROW_NUMBER() OVER (
          PARTITION BY compatibility."partId"
          ORDER BY ${preferredFitmentOrder} compatibility."createdAt" ASC, compatibility.id ASC
        ) AS fitment_rank
      FROM "public"."PartCompatibility" compatibility
      LEFT JOIN "public"."Model" model ON model.id = compatibility."modelId"
      LEFT JOIN "public"."Make" make ON make.id = COALESCE(compatibility."makeId", model."makeId")
      WHERE compatibility."partId" IN (${Prisma.join(partIds)})
    )
    SELECT "partId", "yearStart", "yearEnd", "makeName", "modelName", "fitmentCount"
    FROM ranked_fitments
    WHERE fitment_rank = 1
  `);
}

async function getPublicFitmentOptions() {
  return prisma.$queryRaw<StoreFitmentOption[]>(Prisma.sql`
    SELECT DISTINCT * FROM (
      SELECT
        compatibility."makeId" AS "makeId",
        make.name AS "makeName",
        make.slug AS "makeSlug",
        compatibility."modelId" AS "modelId",
        model.name AS "modelName",
        model."makeId" AS "modelMakeId",
        model.slug AS "modelSlug",
        model."productionStartYear" AS "productionStartYear",
        model."productionEndYear" AS "productionEndYear"
      FROM "public"."PartCompatibility" compatibility
      INNER JOIN "public"."PerformancePart" part ON part.id = compatibility."partId"
      LEFT JOIN "public"."Model" model ON model.id = compatibility."modelId"
      LEFT JOIN "public"."Make" make ON make.id = COALESCE(compatibility."makeId", model."makeId")
      WHERE part.status = 'ACTIVE'
        AND part."sourceUrl" IS NOT NULL
        AND part."sourceConfidence" = 'SOURCE_VERIFIED'
        AND part."imageUrl" IS NOT NULL
        AND (compatibility."makeId" IS NOT NULL OR compatibility."modelId" IS NOT NULL)
      UNION ALL
      SELECT
        NULL AS "makeId",
        make.name AS "makeName",
        make.slug AS "makeSlug",
        model.id AS "modelId",
        model.name AS "modelName",
        model."makeId" AS "modelMakeId",
        model.slug AS "modelSlug",
        model."productionStartYear" AS "productionStartYear",
        model."productionEndYear" AS "productionEndYear"
      FROM "public"."ModelPartComponent" mapping
      INNER JOIN "public"."Model" model ON model.id = mapping."modelId"
      INNER JOIN "public"."Make" make ON make.id = model."makeId"
      WHERE mapping.active = true
      UNION ALL
      SELECT
        NULL AS "makeId",
        make.name AS "makeName",
        make.slug AS "makeSlug",
        model.id AS "modelId",
        model.name AS "modelName",
        model."makeId" AS "modelMakeId",
        model.slug AS "modelSlug",
        model."productionStartYear" AS "productionStartYear",
        model."productionEndYear" AS "productionEndYear"
      FROM "public"."Model" model
      INNER JOIN "public"."Make" make ON make.id = model."makeId"
    ) fitments
    ORDER BY "makeName" ASC NULLS LAST, "modelName" ASC NULLS LAST
  `);
}

function mapStorePartRow(part: StorePart, compatibility: StoreCompatibilitySummary | null): PartsStorePartRow {
  const bestOffer = part.offers.find((offer) => !offer.expiresAt || offer.expiresAt > new Date()) ?? null;
  return {
    id: part.id,
    name: part.name,
    partNumber: part.partNumber,
    detailPath: getPartDetailPath(part),
    description: part.description,
    imageUrl: part.imageUrl,
    priceLabel: bestOffer
      ? `${formatCurrency(bestOffer.priceCents, bestOffer.currency)} on ${formatProvider(bestOffer.provider)}`
      : part.retailPriceCents != null
        ? `Reference ${formatCurrency(part.retailPriceCents, "USD")}`
        : "No active offer",
    hpGainLabel: part.estimatedHpGain === null ? null : `+${part.estimatedHpGain.toLocaleString()} hp`,
    torqueGainLabel: part.estimatedTorqueGain === null ? null : `+${part.estimatedTorqueGain.toLocaleString()} lb-ft`,
    categoryId: part.categoryId,
    categoryName: part.category.name,
    brandId: part.brandId,
    brandName: part.brand.name,
    brandLogoUrl: part.brand.logoUrl,
    brandLogoBackground: part.brand.logoBackground,
    brandLogoNeedsReview: part.brand.logoNeedsReview,
    fitmentSummary: compatibility ? formatCompatibility(compatibility) : null,
    fitmentCount: compatibility?.fitmentCount ?? 0,
  };
}

function formatCurrency(value: number | null, currency: string) {
  if (value === null) return "Price unavailable";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value / 100);
}

function formatProvider(value: string) {
  return value === "EBAY" ? "eBay" : value.replace(/_/g, " ");
}

function formatCompatibility(fitment: StoreCompatibilitySummary) {
  const makeModel = [fitment.makeName, fitment.modelName].filter(Boolean).join(" ");
  const years = fitment.yearStart && fitment.yearEnd
    ? fitment.yearStart === fitment.yearEnd ? String(fitment.yearStart) : `${fitment.yearStart}-${fitment.yearEnd}`
    : fitment.yearStart ? `${fitment.yearStart}+` : fitment.yearEnd ? `Through ${fitment.yearEnd}` : null;
  return [makeModel || "Universal", years].filter(Boolean).join(" · ");
}
