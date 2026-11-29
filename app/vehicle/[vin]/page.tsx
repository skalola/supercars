/* eslint-disable @next/next/no-img-element */

import type { Metadata } from "next";
import type { VehicleGalleryImage } from "@/components/market/VehiclePhotoGallery";
import { VehicleUserStateProvider } from "@/components/garage/VehicleUserState";
import { getVehicleHeroImage, isNonVehicleImageUrl } from "@/lib/vehicle-images";
import { calculateModifiedPerformance } from "@/lib/parts/performance";
import { rankBuildAwarePartRecommendations } from "@/lib/parts/recommendations";
import { Suspense, type CSSProperties } from "react";
import { absoluteUrl, buildPublicMetadata, privateMetadata, safeJsonLd } from "@/lib/seo";
import { VehicleUserActions } from "./VehicleUserActions";
import { VehicleOwnerServiceAction } from "./VehicleOwnerServiceAction";
import { VehicleStatusAlert } from "./VehicleStatusAlert";
import {
  VehicleWorkspace,
  VehicleWorkspaceDashboard,
} from "@/components/vehicle-workspace/VehicleWorkspace";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ServiceRecordsPanel } from "@/components/vehicle-workspace/ServiceRecordsPanel";
import { MaintenancePanel } from "@/components/vehicle-workspace/MaintenancePanel";
import { MarketIntelligencePanel } from "@/components/vehicle-workspace/MarketIntelligencePanel";
import { BuildSheetPanel } from "@/components/vehicle-workspace/BuildSheetPanel";
import { RecommendedPartsPanel } from "@/components/vehicle-workspace/RecommendedPartsPanel";
import { projectMarketIntelligence } from "@/modules/market-intelligence/presentation/market-summary";
import { projectBuildPerformance, projectBuildSheet } from "@/modules/parts-build/presentation/build-sheet";
import { createRecommendedPartCard } from "@/modules/parts-build/presentation/recommendations";
import { createPassportCardView } from "@/modules/vehicle-workspace/presentation/identity";
import {
  createVehicleGallery,
  isLikelyDetailVehicleImage,
  selectVehicleModelHeroImage,
} from "@/modules/vehicle-workspace/presentation/media";
import { projectServiceRecordRows } from "@/modules/service-intelligence/presentation/service-records";
import { getMaintenanceHealth, getMaintenanceSummary } from "@/modules/maintenance/domain/maintenance-health";
import {
  getPublicVehicleMetadata,
  getPublicVehiclePageRecord,
  getPublicVehiclePageSupportingData,
  getPublicVehicleRecommendationOffers,
} from "@/modules/vehicle-workspace/application/public-vehicle-page-query";
import {
  formatPartPrice,
  formatPartYearRange,
  formatPerformanceMetric,
} from "@/modules/vehicle-workspace/presentation/formatters";

type VehiclePageProps = {
  params: Promise<{ vin: string }>;
};

export const revalidate = 900;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: VehiclePageProps): Promise<Metadata> {
  const { vin } = await params;
  const vehicle = await getPublicVehiclePageRecord(vin);
  if (!vehicle || ["REMOVED", "NEEDS_REVIEW", "ADMIN_TEST"].includes(vehicle.inventoryStatus || "")) return privateMetadata;
  const name = [vehicle.year, vehicle.model.make.name, vehicle.model.name, vehicle.trim].filter(Boolean).join(" ");
  const listing = await getPublicVehicleMetadata(vehicle.id);
  const price = listing?.askingPrice || listing?.price;
  const details = [
    vehicle.mileage != null ? `${vehicle.mileage.toLocaleString()} miles` : null,
    price != null ? `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(price)}` : null,
  ].filter(Boolean).join(" and ");

  return buildPublicMetadata({
    title: `${name} Vehicle Passport`,
    description: `View the VIN-backed ${name} vehicle passport${details ? ` with ${details}` : ""}, market intelligence, maintenance guidance, and ownership details.`,
    path: `/vehicle/${vin}`,
    image: vehicle.photos[0]?.filePath || vehicle.images[0]?.url || listing?.imageUrl || vehicle.model.images[0]?.url,
    keywords: [name, `${vehicle.model.name} value`, `${vehicle.model.name} maintenance`, "vehicle passport"],
  });
}

export default async function VehiclePage({ params }: VehiclePageProps) {
  const { vin } = await params;
  const vehicle = await getPublicVehiclePageRecord(vin);

  if (!vehicle || vehicle.inventoryStatus === "REMOVED" || vehicle.inventoryStatus === "NEEDS_REVIEW") {
    return (
      <main className="page-shell">
        <h1>Vehicle not found</h1>
      </main>
    );
  }

  if (vehicle.inventoryStatus === "ADMIN_TEST") {
    return (
      <main className="page-shell">
        <h1>Vehicle not found</h1>
      </main>
    );
  }

  const installedCatalogPartIds = new Set<string>(
    (vehicle.installedParts || [])
      .map((installedPart) => installedPart.partId)
      .filter((partId): partId is string => Boolean(partId))
  );
  const { maintenanceRules, market, rawRecommendedParts, listings } = await getPublicVehiclePageSupportingData(
    vehicle,
    Array.from(installedCatalogPartIds),
  );

  const performanceSummary = calculateModifiedPerformance({
    stockHorsepower: vehicle.engineHP || vehicle.model.spec?.horsepower,
    stockTorque: vehicle.model.spec?.torque,
    installedParts: vehicle.installedParts || [],
  });
  const rankedRecommendedParts = rankBuildAwarePartRecommendations({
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
  const recommendationComponentIds = [...new Set(
    rankedRecommendedParts
      .map((part) => part.componentTypeId)
      .filter((id): id is string => Boolean(id)),
  )];
  const recommendationCategorySlugs = [...new Set(rankedRecommendedParts.map((part) => part.category.slug))];
  const recommendationOfferContexts = await getPublicVehicleRecommendationOffers(
    vehicle.modelId,
    recommendationComponentIds,
    recommendationCategorySlugs,
  );
  const ebayOfferByComponent = new Map<string, (typeof recommendationOfferContexts)[number]["offer"]>();
  const ebayOfferByCategory = new Map<string, (typeof recommendationOfferContexts)[number]["offer"]>();
  for (const context of recommendationOfferContexts) {
    if (!ebayOfferByComponent.has(context.modelPartComponent.componentTypeId)) {
      ebayOfferByComponent.set(context.modelPartComponent.componentTypeId, context.offer);
    }
    const categorySlug = context.modelPartComponent.componentType.category.slug;
    if (!ebayOfferByCategory.has(categorySlug)) ebayOfferByCategory.set(categorySlug, context.offer);
  }
  const recommendedParts = rankedRecommendedParts
    .map((part) => ({
      ...part,
      ebayOffer: (part.componentTypeId ? ebayOfferByComponent.get(part.componentTypeId) : undefined)
        || ebayOfferByCategory.get(part.category.slug),
    }))
    .filter((part) => Boolean(part.ebayOffer))
    .slice(0, 3);
  const recommendedPartCards = recommendedParts.map((part) => {
    const fitment = part.compatibility.map(formatPartCompatibility).filter(Boolean);
    const ebayOffer = part.ebayOffer!;
    const displayPrice = ebayOffer.priceCents ?? part.retailPriceCents;
    return createRecommendedPartCard({
      id: part.id,
      href: `/out/parts/offers/${ebayOffer.id}?source=vehicle-recommendation&vehicleId=${vehicle.id}`,
      title: ebayOffer.title,
      categoryLabel: part.category.name,
      brandLabel: ebayOffer.brandName || part.brand.name,
      imageUrl: ebayOffer.imageUrl || part.imageUrl,
      detailLabel: [formatPartPrice(displayPrice), part.estimatedHpGain ? `+${part.estimatedHpGain.toLocaleString()} hp` : null, fitment[0]].filter(Boolean).join(" · "),
      reason: part.recommendationReason,
      ctaLabel: "View on eBay",
      ariaLabel: `View ${ebayOffer.title} on eBay`,
    });
  });

  const priorityOrder: Record<string, number> = {
    REQUIRED: 1,
    RECOMMENDED: 2,
    INSPECT: 3
  };

  const sortedRules = [...maintenanceRules].sort((a, b) => {
    const pA = priorityOrder[a.priority] || 99;
    const pB = priorityOrder[b.priority] || 99;
    if (pA !== pB) return pA - pB;
    return (a.intervalMiles || 0) - (b.intervalMiles || 0);
  });

  // Owner-entered passport mileage is the freshest value; imported vehicle mileage is the fallback.
  const currentMileage = vehicle.profile?.currentMileage ?? vehicle.mileage ?? null;

  let resolvedHeroImage = getVehicleHeroImage(vehicle);

  const activeListing = [...listings]
    .sort((a, b) => {
      if (Boolean(b.url) !== Boolean(a.url)) return Boolean(b.url) ? 1 : -1;
      const priceA = a.askingPrice ?? a.price ?? Infinity;
      const priceB = b.askingPrice ?? b.price ?? Infinity;
      if (priceA !== priceB) return priceA - priceB;
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    })[0];
  
  const hasOwnerPhotos = vehicle.photos && vehicle.photos.length > 0;
  const validImportedVehicleImages = (vehicle.images || []).filter(
    (image) =>
      image.validationStatus !== "IMAGE_UNVERIFIED" &&
      image.validationStatus !== "IMAGE_MISMATCH" &&
      !isNonVehicleImageUrl(image.url) &&
      !isLikelyDetailVehicleImage([image.url, image.alt].filter(Boolean).join(" "))
  );
  const modelHeroImage = selectVehicleModelHeroImage(vehicle.model.images, isNonVehicleImageUrl);
  if (!hasOwnerPhotos) {
    const primaryImportedHero = validImportedVehicleImages.find((image) => image.isPrimary)?.url || validImportedVehicleImages[0]?.url || null;
    if (validImportedVehicleImages.length >= 3 && primaryImportedHero) {
      resolvedHeroImage = primaryImportedHero;
    } else if (modelHeroImage) {
      resolvedHeroImage = modelHeroImage;
    } else if (activeListing?.imageUrl && !isLikelyDetailVehicleImage(activeListing.imageUrl)) {
      resolvedHeroImage = activeListing.imageUrl;
    }
  }
  
  const isForSale = !!activeListing;
  const askingPrice = activeListing?.askingPrice || activeListing?.price || null;
  const localSeller = activeListing?.seller || null;
  const localSellerLabel = localSeller?.username || localSeller?.name || "SUPERCAR DASH owner";
  const localSellerHref = localSeller?.username ? `/garage/${localSeller.username}` : "/garage";
  const originalListingUrl = activeListing?.sellerId
    ? null
    : activeListing?.url || listings.find((listing) => !listing.sellerId && listing.url)?.url || null;
  const matchingInventoryHref = `/inventory?make=${encodeURIComponent(vehicle.model.make.slug)}&model=${encodeURIComponent(vehicle.model.slug)}`;
  const matchingPartsHref = `/parts?make=${encodeURIComponent(vehicle.model.make.slug)}&model=${encodeURIComponent(vehicle.model.slug)}&vehicleId=${encodeURIComponent(vehicle.id)}`;
  const vehicleTitle = `${vehicle.year} ${vehicle.model.make.name} ${vehicle.model.name}`;
  const galleryImages: VehicleGalleryImage[] = createVehicleGallery({
    title: vehicleTitle,
    heroUrl: resolvedHeroImage,
    ownerPhotos: vehicle.photos.map((photo) => ({
      id: `owner-photo-${photo.id}`,
      src: photo.filePath,
      alt: photo.caption,
      caption: photo.caption,
    })),
    importedImages: vehicle.images
      .filter((image) => image.validationStatus !== "IMAGE_UNVERIFIED" && image.validationStatus !== "IMAGE_MISMATCH" && !isNonVehicleImageUrl(image.url))
      .map((image) => ({ id: `imported-image-${image.id}`, src: image.url, alt: image.alt })),
    listingImageUrl: activeListing?.imageUrl,
  });
  const heroStyle = resolvedHeroImage
    ? ({ "--vehicle-passport-hero-image": `url("${resolvedHeroImage}")` } as CSSProperties)
    : undefined;
  const primaryPassportFields: ReadonlyArray<readonly [string, string | number | null | undefined]> = [
    ["VIN", vehicle.vin],
    ["Year", vehicle.year],
    ["Make", vehicle.model.make.name],
    ["Model", vehicle.model.name],
    ["Trim", vehicle.trim],
    ["Drivetrain", vehicle.drivetrain],
    ["Transmission", vehicle.transmission],
    ["Engine", vehicle.engine || vehicle.model.spec?.engine],
    ["Exterior Color", vehicle.profile?.exteriorColor || vehicle.color],
    ["Mileage", currentMileage !== null && currentMileage !== undefined ? `${currentMileage.toLocaleString()} mi` : null],
  ];
  const vehiclePassportView = createPassportCardView({
    kind: "VIN",
    status: vehicle.status === "CLAIMED" ? "Verified" : "Decoded",
    logoUrl: vehicle.model.make.logoUrl,
    fields: primaryPassportFields,
  });
  const firstMaintenanceRule = sortedRules[0] ?? null;
  const maintenanceSummary = getMaintenanceSummary(firstMaintenanceRule, currentMileage, vehicle.serviceRecords);
  const maintenanceHealth = getMaintenanceHealth(currentMileage, sortedRules, vehicle.serviceRecords);
  const serviceRecordRows = projectServiceRecordRows(vehicle.serviceRecords);
  const marketView = projectMarketIntelligence(market);
  const buildSheetRows = projectBuildSheet(vehicle.installedParts, vehicle.modifications);
  const buildPerformance = projectBuildPerformance(performanceSummary);
  const estimatedVehicleValue = market.range ? `$${market.range.averageAskingPrice.toLocaleString()}` : askingPrice ? `$${askingPrice.toLocaleString()}` : "Pending";
  const priceStatLabel = isForSale ? "List Price" : "Est. Value";
  const priceStatValue = isForSale && askingPrice ? `$${askingPrice.toLocaleString()}` : estimatedVehicleValue;
  const galleryPreviewImages = galleryImages.length >= 3 ? galleryImages.slice(0, 5) : [];
  const vehicleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Vehicle",
    name: vehicleTitle,
    url: absoluteUrl(`/vehicle/${vehicle.vin}`),
    vehicleIdentificationNumber: vehicle.vin,
    vehicleModelDate: String(vehicle.year),
    model: vehicle.model.name,
    manufacturer: {
      "@type": "Organization",
      name: vehicle.model.make.name,
    },
    color: vehicle.profile?.exteriorColor || vehicle.color || undefined,
    image: resolvedHeroImage ? [absoluteUrl(resolvedHeroImage)] : undefined,
    mileageFromOdometer: currentMileage != null ? {
      "@type": "QuantitativeValue",
      value: currentMileage,
      unitCode: "SMI",
    } : undefined,
    offers: isForSale && askingPrice ? {
      "@type": "Offer",
      price: askingPrice,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: absoluteUrl(`/vehicle/${vehicle.vin}`),
    } : undefined,
  };

  return (
    <VehicleUserStateProvider vin={vehicle.vin}>
      <VehicleWorkspace surface="vehicle">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(vehicleJsonLd) }} />
        <section className={`vehicle-intelligence-hero${hasOwnerPhotos ? " has-owner-photo" : ""}`} style={heroStyle}>
          <div className="vehicle-intelligence-hero-shade" aria-hidden="true" />
          <div className="vehicle-intelligence-hero-copy">
            <span className="vehicle-intelligence-kicker">{vehicle.status === "CLAIMED" ? "Claimed Garage" : isForSale ? "Market Listing" : "Vehicle Passport"}</span>
            <h1>{vehicleTitle}</h1>
            <div className="vehicle-intelligence-meta">
              {isForSale ? <span className="is-sale">For Sale</span> : null}
              <span>VIN {vehicle.vin}</span>
              {vehicle.status === "CLAIMED" ? <span className="is-verified">VIN Verified</span> : null}
              {vehicle.trim ? <span>{vehicle.trim}</span> : null}
            </div>
            <div className="vehicle-intelligence-hero-stats" aria-label="Vehicle hero stats">
              <article>
                <span>Mileage</span>
                <strong>{currentMileage !== null && currentMileage !== undefined ? currentMileage.toLocaleString() : "Pending"}{currentMileage !== null && currentMileage !== undefined ? <small> mi</small> : null}</strong>
              </article>
              <article>
                <span>Horsepower</span>
                <strong>{formatPerformanceMetric(performanceSummary.stockHorsepower, "hp")}</strong>
              </article>
              <article>
                <span>Torque</span>
                <strong>{formatPerformanceMetric(performanceSummary.stockTorque, "lb-ft")}</strong>
              </article>
              <article>
                <span>{priceStatLabel}</span>
                <strong>{priceStatValue}</strong>
              </article>
            </div>
            {galleryPreviewImages.length > 0 ? (
              <div className="vehicle-intelligence-thumbs" aria-label="Vehicle photo thumbnails">
                {galleryPreviewImages.map((image) => (
                  <img key={image.id} src={image.src} alt="" loading="lazy" />
                ))}
              </div>
            ) : null}
          </div>

          <VehicleUserActions
            vin={vehicle.vin}
            modelId={vehicle.modelId}
            year={vehicle.year}
            make={vehicle.model.make.name}
            model={vehicle.model.name}
            mileage={vehicle.profile?.currentMileage ?? vehicle.mileage}
            color={vehicle.profile?.exteriorColor || vehicle.color}
            matchingPartsHref={matchingPartsHref}
            listing={activeListing ? {
              id: activeListing.id,
              askingPrice: askingPrice || 0,
              originalListingUrl,
              listedByLabel: localSeller ? localSellerLabel : null,
              listedByHref: localSeller ? localSellerHref : null,
            } : null}
            defaultRule={firstMaintenanceRule}
          />

        </section>

        <Suspense fallback={null}><VehicleStatusAlert /></Suspense>

        <VehicleWorkspaceDashboard>
          <div className="vehicle-intelligence-main-column">
            <PassportCard view={vehiclePassportView} />

            <MarketIntelligencePanel
              modelId={vehicle.modelId}
              view={marketView}
              inventoryHref={matchingInventoryHref}
            />

            <ServiceRecordsPanel
              records={serviceRecordRows}
              actions={<VehicleOwnerServiceAction vin={vehicle.vin} />}
            />

          </div>

          <aside className="vehicle-intelligence-side-column">
            <MaintenancePanel
              serviceName={firstMaintenanceRule?.serviceName ?? "Recommendations pending"}
              description={firstMaintenanceRule?.description ?? (currentMileage === null || currentMileage === undefined
                ? "Add current mileage to personalize service timing."
                : "Service guidance is based on mileage and passport history.")}
              dueAt={maintenanceSummary.dueAt}
              orBy={maintenanceSummary.orBy}
              health={maintenanceHealth}
            />

            <BuildSheetPanel rows={buildSheetRows} performance={buildPerformance} />

            <RecommendedPartsPanel
              title="Next Recommended Parts"
              browseHref={matchingPartsHref}
              browseLabel="View Parts Store"
              items={recommendedPartCards}
              variant="VEHICLE"
              emptyState={<p className="vehicle-intelligence-empty">No current verified eBay offers are available for the recommended upgrades.</p>}
            />
          </aside>
        </VehicleWorkspaceDashboard>
      </VehicleWorkspace>
    </VehicleUserStateProvider>
    );
}

function formatPartCompatibility(partCompatibility: {
  make: { name: string } | null;
  model: { name: string } | null;
  yearStart: number | null;
  yearEnd: number | null;
}) {
  const makeModel = [partCompatibility.make?.name, partCompatibility.model?.name].filter(Boolean).join(" ");
  const years = formatPartYearRange(partCompatibility.yearStart, partCompatibility.yearEnd);
  const details = [makeModel || "Universal", years].filter(Boolean);
  return details.join(" · ");
}
