import type { Prisma } from "@prisma/client";

export const publicReadyPartWhere = {
  status: "ACTIVE",
  sourceUrl: { not: null },
  sourceConfidence: "SOURCE_VERIFIED",
  imageUrl: { not: null },
  compatibility: {
    some: {
      OR: [
        { makeId: { not: null } },
        { modelId: { not: null } },
      ],
    },
  },
} satisfies Prisma.PerformancePartWhereInput;

export type AdminPartFilters = {
  search: string;
  category: string;
  brand: string;
  status: string;
  trust: string;
};

export function getAdminPartWhere(filters: AdminPartFilters): Prisma.PerformancePartWhereInput {
  const predicates: Prisma.PerformancePartWhereInput[] = [];
  if (filters.category) predicates.push({ category: { name: filters.category } });
  if (filters.brand) predicates.push({ brand: { name: filters.brand } });
  if (filters.status) predicates.push({ status: filters.status });
  if (filters.trust === "PUBLIC_READY") predicates.push(publicReadyPartWhere);
  if (filters.trust === "NEEDS_REVIEW") predicates.push({ NOT: publicReadyPartWhere });
  if (filters.search) {
    predicates.push({
      OR: [
        { name: { contains: filters.search, mode: "insensitive" } },
        { partNumber: { contains: filters.search, mode: "insensitive" } },
        { category: { name: { contains: filters.search, mode: "insensitive" } } },
        { brand: { name: { contains: filters.search, mode: "insensitive" } } },
        { compatibility: { some: { make: { name: { contains: filters.search, mode: "insensitive" } } } } },
        { compatibility: { some: { model: { name: { contains: filters.search, mode: "insensitive" } } } } },
      ],
    });
  }
  return predicates.length > 0 ? { AND: predicates } : {};
}

export type AffiliateClickRoute = {
  type: "affiliate" | "source" | "unknown";
  source: string | null;
};

export function parseAffiliateClickRoute(sourcePath: string | null): AffiliateClickRoute {
  if (!sourcePath) return { type: "unknown", source: null };
  if (sourcePath.startsWith("affiliate:")) {
    return { type: "affiliate", source: sourcePath.slice("affiliate:".length) };
  }
  if (sourcePath.startsWith("source:")) {
    return { type: "source", source: sourcePath.slice("source:".length) };
  }
  return { type: "unknown", source: sourcePath };
}

export function countAffiliateClickRoutes(clicks: Array<{ sourcePath: string | null }>) {
  return clicks.reduce(
    (counts, click) => {
      const route = parseAffiliateClickRoute(click.sourcePath);
      if (route.type === "affiliate") counts.affiliate += 1;
      if (route.type === "source") counts.source += 1;
      return counts;
    },
    { affiliate: 0, source: 0 },
  );
}
