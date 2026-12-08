import type { Metadata } from "next";
import { getVehicleHeroImage, isNonVehicleImageUrl } from "@/lib/vehicle-images";
import { calculateModifiedPerformance } from "@/lib/parts/performance";
import { rankBuildAwarePartRecommendations } from "@/lib/parts/recommendations";
import { absoluteUrl, buildPublicMetadata, privateMetadata } from "@/lib/seo";
import { projectMarketIntelligence } from "@/modules/market-intelligence/presentation/market-summary";
import { projectBuildPerformance, projectBuildSheet } from "@/modules/parts-build/presentation/build-sheet";
import { createRecommendedPartCard } from "@/modules/parts-build/presentation/recommendations";
import { projectServiceRecordRows } from "@/modules/service-intelligence/presentation/service-records";
import { getMaintenanceHealth, getMaintenanceSummary } from "@/modules/maintenance/domain/maintenance-health";
import { createPassportCardView } from "../presentation/identity";
import { createVehicleGallery, isLikelyDetailVehicleImage, selectVehicleModelHeroImage } from "../presentation/media";
import { formatPartPrice, formatPartYearRange, formatPerformanceMetric } from "../presentation/formatters";
import {
  getPublicVehicleMetadata,
  getPublicVehiclePageRecord,
  getPublicVehiclePageSupportingData,
  getPublicVehicleRecommendationOffers,
} from "./public-vehicle-page-query";

const PRIVATE_INVENTORY_STATUSES = ["REMOVED", "NEEDS_REVIEW", "ADMIN_TEST"];

export async function getVehicleWorkspaceMetadata(vin: string): Promise<Metadata> {
  const vehicle = await getPublicVehiclePageRecord(vin);
  if (!vehicle || PRIVATE_INVENTORY_STATUSES.includes(vehicle.inventoryStatus || "")) return privateMetadata;
  const name = [vehicle.year, vehicle.model.make.name, vehicle.model.name, vehicle.trim].filter(Boolean).join(" ");
  const listing = await getPublicVehicleMetadata(vehicle.id);
  const price = listing?.askingPrice || listing?.price;
  const details = [
    vehicle.mileage != null ? `${vehicle.mileage.toLocaleString()} miles` : null,
    price != null ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(price) : null,
  ].filter(Boolean).join(" and ");
  return buildPublicMetadata({
    title: `${name} Vehicle Passport`,
    description: `View the VIN-backed ${name} vehicle passport${details ? ` with ${details}` : ""}, market intelligence, maintenance guidance, and ownership details.`,
    path: `/vehicle/${vin}`,
    image: vehicle.photos[0]?.filePath || vehicle.images[0]?.url || listing?.imageUrl || vehicle.model.images[0]?.url,
    keywords: [name, `${vehicle.model.name} value`, `${vehicle.model.name} maintenance`, "vehicle passport"],
  });
}

export async function loadVehicleWorkspace(vin: string) {
  const vehicle = await getPublicVehiclePageRecord(vin);
  if (!vehicle || PRIVATE_INVENTORY_STATUSES.includes(vehicle.inventoryStatus || "")) return { status: "NOT_FOUND" as const };
  const installedPartIds = (vehicle.installedParts || []).map(({ partId }) => partId).filter((id): id is string => Boolean(id));
  const { maintenanceRules, market, rawRecommendedParts, listings } = await getPublicVehiclePageSupportingData(vehicle, [...new Set(installedPartIds)]);
  const performance = calculateModifiedPerformance({
    stockHorsepower: vehicle.engineHP || vehicle.model.spec?.horsepower,
    stockTorque: vehicle.model.spec?.torque,
    installedParts: vehicle.installedParts || [],
  });
  const rankedParts = rankBuildAwarePartRecommendations({
    candidates: rawRecommendedParts,
    installedParts: vehicle.installedParts || [],
    vehicle: {
      engine: vehicle.engine || vehicle.model.spec?.engine,
      transmission: vehicle.transmission || vehicle.model.spec?.transmission,
      trim: vehicle.trim,
      drivetrain: vehicle.drivetrain || vehicle.model.spec?.drivetrain,
      forcedInduction: vehicle.turbo,
      stockHorsepower: vehicle.engineHP || vehicle.model.spec?.horsepower,
      stockTorque: vehicle.model.spec?.torque,
    },
    limit: 12,
  });
  const componentIds = [...new Set(rankedParts.map(({ componentTypeId }) => componentTypeId).filter((id): id is string => Boolean(id)))];
  const categorySlugs = [...new Set(rankedParts.map(({ category }) => category.slug))];
  const offerContexts = await getPublicVehicleRecommendationOffers(vehicle.modelId, componentIds, categorySlugs);
  const offerByComponent = new Map<string, (typeof offerContexts)[number]["offer"]>();
  const offerByCategory = new Map<string, (typeof offerContexts)[number]["offer"]>();
  for (const context of offerContexts) {
    if (!offerByComponent.has(context.modelPartComponent.componentTypeId)) offerByComponent.set(context.modelPartComponent.componentTypeId, context.offer);
    const slug = context.modelPartComponent.componentType.category.slug;
    if (!offerByCategory.has(slug)) offerByCategory.set(slug, context.offer);
  }
  const recommendedParts = rankedParts.map((part) => ({
    ...part,
    offer: (part.componentTypeId ? offerByComponent.get(part.componentTypeId) : undefined) || offerByCategory.get(part.category.slug),
  })).filter((part) => Boolean(part.offer)).slice(0, 3).map((part) => {
    const offer = part.offer!;
    const fitment = part.compatibility.map(formatPartCompatibility).filter(Boolean);
    return createRecommendedPartCard({
      id: part.id,
      href: `/out/parts/offers/${offer.id}?source=vehicle-recommendation&vehicleId=${vehicle.id}`,
      title: offer.title,
      categoryLabel: part.category.name,
      brandLabel: offer.brandName || part.brand.name,
      imageUrl: offer.imageUrl || part.imageUrl,
      detailLabel: [formatPartPrice(offer.priceCents ?? part.retailPriceCents), part.estimatedHpGain ? `+${part.estimatedHpGain.toLocaleString()} hp` : null, fitment[0]].filter(Boolean).join(" · "),
      reason: part.recommendationReason,
      ctaLabel: "View on eBay",
      ariaLabel: `View ${offer.title} on eBay`,
    });
  });
  const priority: Record<string, number> = { REQUIRED: 1, RECOMMENDED: 2, INSPECT: 3 };
  const rules = [...maintenanceRules].sort((a, b) => (priority[a.priority] || 99) - (priority[b.priority] || 99) || (a.intervalMiles || 0) - (b.intervalMiles || 0));
  const currentMileage = vehicle.profile?.currentMileage ?? vehicle.mileage ?? null;
  const activeListing = [...listings].sort((a, b) => {
    if (Boolean(b.url) !== Boolean(a.url)) return Boolean(b.url) ? 1 : -1;
    return (a.askingPrice ?? a.price ?? Infinity) - (b.askingPrice ?? b.price ?? Infinity)
      || new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
  })[0];
  const hasOwnerPhotos = vehicle.photos.length > 0;
  const validImportedImages = vehicle.images.filter((image) => image.validationStatus !== "IMAGE_UNVERIFIED"
    && image.validationStatus !== "IMAGE_MISMATCH" && !isNonVehicleImageUrl(image.url)
    && !isLikelyDetailVehicleImage([image.url, image.alt].filter(Boolean).join(" ")));
  let heroImageUrl = getVehicleHeroImage(vehicle);
  const modelHero = selectVehicleModelHeroImage(vehicle.model.images, isNonVehicleImageUrl);
  if (!hasOwnerPhotos) {
    const importedHero = validImportedImages.find(({ isPrimary }) => isPrimary)?.url || validImportedImages[0]?.url || null;
    if (validImportedImages.length >= 3 && importedHero) heroImageUrl = importedHero;
    else if (modelHero) heroImageUrl = modelHero;
    else if (activeListing?.imageUrl && !isLikelyDetailVehicleImage(activeListing.imageUrl)) heroImageUrl = activeListing.imageUrl;
  }
  const askingPrice = activeListing?.askingPrice || activeListing?.price || null;
  const localSeller = activeListing?.seller || null;
  const title = `${vehicle.year} ${vehicle.model.make.name} ${vehicle.model.name}`;
  const gallery = createVehicleGallery({
    title, heroUrl: heroImageUrl,
    ownerPhotos: vehicle.photos.map((photo) => ({ id: `owner-photo-${photo.id}`, src: photo.filePath, alt: photo.caption, caption: photo.caption })),
    importedImages: vehicle.images.filter((image) => image.validationStatus !== "IMAGE_UNVERIFIED" && image.validationStatus !== "IMAGE_MISMATCH" && !isNonVehicleImageUrl(image.url))
      .map((image) => ({ id: `imported-image-${image.id}`, src: image.url, alt: image.alt })),
    listingImageUrl: activeListing?.imageUrl,
  });
  const firstRule = rules[0] ?? null;
  const maintenanceSummary = getMaintenanceSummary(firstRule, currentMileage, vehicle.serviceRecords);
  const isForSale = Boolean(activeListing);
  const estimatedValue = market.range ? `$${market.range.averageAskingPrice.toLocaleString()}` : askingPrice ? `$${askingPrice.toLocaleString()}` : "Pending";
  const inventoryHref = `/inventory?make=${encodeURIComponent(vehicle.model.make.slug)}&model=${encodeURIComponent(vehicle.model.slug)}`;
  const partsHref = `/parts?make=${encodeURIComponent(vehicle.model.make.slug)}&model=${encodeURIComponent(vehicle.model.slug)}&vehicleId=${encodeURIComponent(vehicle.id)}`;

  return { status: "READY" as const, view: {
    vin: vehicle.vin, modelId: vehicle.modelId, vehicleId: vehicle.id, year: vehicle.year,
    makeName: vehicle.model.make.name, modelName: vehicle.model.name, trim: vehicle.trim,
    status: vehicle.status, title, currentMileage, hasOwnerPhotos, heroImageUrl,
    galleryPreviewImages: gallery.length >= 3 ? gallery.slice(0, 5) : [],
    stats: [
      { label: "Mileage", value: currentMileage != null ? currentMileage.toLocaleString() : "Pending", suffix: currentMileage != null ? " mi" : null },
      { label: "Horsepower", value: formatPerformanceMetric(performance.stockHorsepower, "hp"), suffix: null },
      { label: "Torque", value: formatPerformanceMetric(performance.stockTorque, "lb-ft"), suffix: null },
      { label: isForSale ? "List Price" : "Est. Value", value: isForSale && askingPrice ? `$${askingPrice.toLocaleString()}` : estimatedValue, suffix: null },
    ],
    actions: {
      mileage: vehicle.profile?.currentMileage ?? vehicle.mileage,
      color: vehicle.profile?.exteriorColor || vehicle.color,
      partsHref,
      listing: activeListing ? {
        id: activeListing.id, askingPrice: askingPrice || 0,
        originalListingUrl: activeListing.sellerId ? null : activeListing.url || listings.find((listing) => !listing.sellerId && listing.url)?.url || null,
        listedByLabel: localSeller ? localSeller.username || localSeller.name || "SUPERCAR DASH owner" : null,
        listedByHref: localSeller ? localSeller.username ? `/garage/${localSeller.username}` : "/garage" : null,
      } : null,
      defaultRule: firstRule,
    },
    passport: createPassportCardView({
      kind: "VIN", status: vehicle.status === "CLAIMED" ? "Verified" : "Decoded", logoUrl: vehicle.model.make.logoUrl,
      fields: [["VIN", vehicle.vin], ["Year", vehicle.year], ["Make", vehicle.model.make.name], ["Model", vehicle.model.name],
        ["Trim", vehicle.trim], ["Drivetrain", vehicle.drivetrain], ["Transmission", vehicle.transmission],
        ["Engine", vehicle.engine || vehicle.model.spec?.engine], ["Exterior Color", vehicle.profile?.exteriorColor || vehicle.color],
        ["Mileage", currentMileage != null ? `${currentMileage.toLocaleString()} mi` : null]],
    }),
    market: projectMarketIntelligence(market), inventoryHref,
    serviceRecords: projectServiceRecordRows(vehicle.serviceRecords),
    maintenance: {
      serviceName: firstRule?.serviceName ?? "Recommendations pending",
      description: firstRule?.description ?? (currentMileage == null ? "Add current mileage to personalize service timing." : "Service guidance is based on mileage and passport history."),
      dueAt: maintenanceSummary.dueAt, orBy: maintenanceSummary.orBy,
      health: getMaintenanceHealth(currentMileage, rules, vehicle.serviceRecords),
    },
    buildRows: projectBuildSheet(vehicle.installedParts, vehicle.modifications),
    buildPerformance: projectBuildPerformance(performance), recommendedParts, partsHref,
    jsonLd: {
      "@context": "https://schema.org", "@type": "Vehicle", name: title, url: absoluteUrl(`/vehicle/${vehicle.vin}`),
      vehicleIdentificationNumber: vehicle.vin, vehicleModelDate: String(vehicle.year), model: vehicle.model.name,
      manufacturer: { "@type": "Organization", name: vehicle.model.make.name },
      color: vehicle.profile?.exteriorColor || vehicle.color || undefined,
      image: heroImageUrl ? [absoluteUrl(heroImageUrl)] : undefined,
      mileageFromOdometer: currentMileage != null ? { "@type": "QuantitativeValue", value: currentMileage, unitCode: "SMI" } : undefined,
      offers: isForSale && askingPrice ? { "@type": "Offer", price: askingPrice, priceCurrency: "USD", availability: "https://schema.org/InStock", url: absoluteUrl(`/vehicle/${vehicle.vin}`) } : undefined,
    },
  } };
}

export type VehicleWorkspacePageView = Extract<Awaited<ReturnType<typeof loadVehicleWorkspace>>, { status: "READY" }>["view"];

function formatPartCompatibility(compatibility: { make: { name: string } | null; model: { name: string } | null; yearStart: number | null; yearEnd: number | null }) {
  const makeModel = [compatibility.make?.name, compatibility.model?.name].filter(Boolean).join(" ");
  return [makeModel || "Universal", formatPartYearRange(compatibility.yearStart, compatibility.yearEnd)].filter(Boolean).join(" · ");
}
