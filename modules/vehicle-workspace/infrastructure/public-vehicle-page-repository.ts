import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getApplicableMaintenanceRules } from "@/lib/maintenance/applicability";
import {
  getExplicitCompatibilityScopeForVehicle,
  getExplicitPartCompatibilityWhereForVehicle,
} from "@/lib/parts/compatibility";

const publicVehiclePageSelect = {
  id: true,
  vin: true,
  modelId: true,
  year: true,
  trim: true,
  color: true,
  mileage: true,
  engine: true,
  turbo: true,
  transmission: true,
  drivetrain: true,
  engineHP: true,
  status: true,
  inventoryStatus: true,
  model: {
    select: {
      name: true,
      slug: true,
      makeId: true,
      make: { select: { name: true, slug: true, logoUrl: true } },
      images: {
        where: { reviewStatus: { notIn: ["NEEDS_REVIEW", "REJECTED"] } },
        select: { url: true, type: true, sourceName: true, attribution: true },
        orderBy: [{ type: "asc" }, { createdAt: "asc" }],
        take: 8,
      },
      spec: { select: { engine: true, horsepower: true, torque: true, transmission: true, drivetrain: true } },
    },
  },
  images: {
    select: { id: true, url: true, alt: true, isPrimary: true, validationStatus: true },
    orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }],
    take: 12,
  },
  profile: { select: { exteriorColor: true, currentMileage: true } },
  modifications: {
    select: {
      id: true,
      name: true,
      brand: true,
      installedDate: true,
      catalogInstall: { select: { id: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 24,
  },
  installedParts: {
    select: {
      id: true,
      partId: true,
      customName: true,
      customBrandName: true,
      installedDate: true,
      hpGainOverride: true,
      torqueGainOverride: true,
      part: {
        select: {
          name: true,
          retailPriceCents: true,
          estimatedHpGain: true,
          estimatedTorqueGain: true,
          category: { select: { name: true, slug: true } },
          brand: { select: { name: true } },
        },
      },
      category: { select: { name: true, slug: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 24,
  },
  serviceRecords: {
    select: { id: true, serviceDate: true, mileage: true, shopName: true, description: true, cost: true },
    orderBy: { serviceDate: "desc" },
    take: 24,
  },
  photos: {
    select: { id: true, filePath: true, caption: true, isHero: true },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }],
    take: 12,
  },
} satisfies Prisma.VehicleSelect;

const publicListingSelect = {
  id: true,
  askingPrice: true,
  price: true,
  url: true,
  imageUrl: true,
  sellerId: true,
  createdAt: true,
  seller: { select: { name: true, username: true } },
} satisfies Prisma.ListingSelect;

const maintenanceRuleSelect = {
  id: true,
  scope: true,
  confidence: true,
  modelId: true,
  category: true,
  serviceName: true,
  description: true,
  intervalMiles: true,
  intervalMonths: true,
  priority: true,
} satisfies Prisma.MaintenanceRuleSelect;

export const getPublicVehiclePageRecord = cache((vin: string) => prisma.vehicle.findUnique({
  where: { vin },
  select: publicVehiclePageSelect,
}));

export type PublicVehiclePageRecord = NonNullable<Awaited<ReturnType<typeof getPublicVehiclePageRecord>>>;

export function getPublicVehicleMetadataListing(vehicleId: string) {
  return prisma.listing.findFirst({
    where: { vehicleId, status: "ACTIVE", validationStatus: "VALID", sellerId: { not: null } },
    select: { imageUrl: true, askingPrice: true, price: true },
  });
}

export function getPublicVehicleMaintenanceRules(vehicle: PublicVehiclePageRecord) {
  return getApplicableMaintenanceRules(prisma, {
    makeId: vehicle.model.makeId,
    modelId: vehicle.modelId,
    year: vehicle.year,
  }, maintenanceRuleSelect);
}

export function getPublicVehicleRecommendedPartCandidates(
  vehicle: PublicVehiclePageRecord,
  installedCatalogPartIds: string[],
) {
  return prisma.performancePart.findMany({
    where: {
      status: "ACTIVE",
      sourceUrl: { not: null },
      sourceConfidence: "SOURCE_VERIFIED",
      imageUrl: { not: null },
      id: installedCatalogPartIds.length > 0 ? { notIn: installedCatalogPartIds } : undefined,
      ...getExplicitPartCompatibilityWhereForVehicle(vehicle),
    },
    select: {
      id: true,
      componentTypeId: true,
      name: true,
      slug: true,
      imageUrl: true,
      retailPriceCents: true,
      description: true,
      estimatedHpGain: true,
      estimatedTorqueGain: true,
      gainBasis: true,
      installComplexity: true,
      category: { select: { name: true, slug: true } },
      brand: { select: { name: true, slug: true } },
      catalogNode: { select: { name: true, slug: true } },
      compatibility: {
        where: getExplicitCompatibilityScopeForVehicle(vehicle),
        select: {
          makeId: true,
          modelId: true,
          yearStart: true,
          yearEnd: true,
          trim: true,
          engine: true,
          notes: true,
          make: { select: { name: true } },
          model: { select: { name: true } },
        },
        orderBy: { createdAt: "asc" },
        take: 2,
      },
    },
    orderBy: [{ category: { displayOrder: "asc" } }, { brand: { name: "asc" } }, { name: "asc" }],
    take: 24,
  });
}

export function getPublicVehicleListings(vehicleId: string) {
  return prisma.listing.findMany({
    where: {
      vehicleId,
      sellerId: { not: null },
      status: "ACTIVE",
      validationStatus: "VALID",
      priceStatus: { not: "PRICE_INVALID" },
      OR: [{ askingPrice: { gte: 10000 } }, { price: { gte: 10000 } }],
    },
    select: publicListingSelect,
    orderBy: [{ askingPrice: "asc" }, { price: "asc" }, { createdAt: "desc" }],
    take: 3,
  });
}

export function getPublicVehicleRecommendationOffers(
  modelId: string,
  componentTypeIds: string[],
  categorySlugs: string[],
) {
  if (componentTypeIds.length === 0 && categorySlugs.length === 0) return Promise.resolve([]);
  return prisma.partOfferContext.findMany({
    where: {
      active: true,
      fitmentConfidence: { in: ["EXACT_MATCH", "HIGH_CONFIDENCE"] },
      modelPartComponent: {
        active: true,
        modelId,
        OR: [
          ...(componentTypeIds.length > 0 ? [{ componentTypeId: { in: componentTypeIds } }] : []),
          ...(categorySlugs.length > 0 ? [{ componentType: { category: { slug: { in: categorySlugs } } } }] : []),
        ],
      },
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
          componentTypeId: true,
          componentType: { select: { category: { select: { slug: true } } } },
        },
      },
      offer: { select: { id: true, title: true, priceCents: true, imageUrl: true, brandName: true } },
    },
    orderBy: [{ confidenceScore: "desc" }, { offer: { priceCents: "asc" } }],
    take: 100,
  });
}
