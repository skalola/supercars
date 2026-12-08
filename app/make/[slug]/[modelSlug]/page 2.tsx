/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { isDisplayableModelImage, selectModelHeroImage } from "@/lib/model-catalog/model-display";
import { absoluteUrl, buildPublicMetadata, humanizeSlug, safeJsonLd } from "@/lib/seo";
import { ModelUserActions } from "@/components/garage/ModelUserActions";
import {
  VehicleWorkspace,
  VehicleWorkspaceDashboard,
  VehicleWorkspaceStats,
} from "@/components/vehicle-workspace/VehicleWorkspace";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ModelFamilyTimeline, ModelHistoryCard } from "@/components/vehicle-workspace/ModelHistory";
import { MarketIntelligencePanel } from "@/components/vehicle-workspace/MarketIntelligencePanel";
import { RecommendedPartsPanel } from "@/components/vehicle-workspace/RecommendedPartsPanel";
import { projectMarketIntelligence } from "@/modules/market-intelligence/presentation/market-summary";
import { createRecommendedPartCard } from "@/modules/parts-build/presentation/recommendations";
import {
  getPublicModelPageRecord,
  getPublicModelPageSupportingData,
  publicMakeExists,
} from "@/modules/vehicle-workspace/application/public-model-page-query";
import { createPassportCardView, orderModelFamilyHistory } from "@/modules/vehicle-workspace/presentation/identity";
import {
  formatEngineeringLabel,
  formatMaintenanceInterval,
  formatPartPrice,
  formatProductionCount,
  formatProductionYears,
} from "@/modules/vehicle-workspace/presentation/formatters";



type ModelImageRecord = {
  id?: string;
  url: string;
  type: string | null;
  source: string | null;
  sourceUrl?: string | null;
  sourceName?: string | null;
  attribution?: string | null;
  attributionUrl?: string | null;
  reviewStatus?: string | null;
};

function getHeroImage(images: ModelImageRecord[]) {
  return selectModelHeroImage(images);
}

function getDisplayableModelImages(images: ModelImageRecord[]) {
  return images.filter(isDisplayableModelImage);
}

type ModelPageProps = {
  params: Promise<{
    slug: string;
    modelSlug: string;
  }>;
};

export const revalidate = 900;
export const dynamicParams = true;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: ModelPageProps): Promise<Metadata> {
  const { slug, modelSlug } = await params;
  const catalogData = await getPublicModelPageRecord(slug, modelSlug);
  const makeName = catalogData?.model.make.name || humanizeSlug(slug);
  const modelName = catalogData?.model.name || humanizeSlug(modelSlug);
  const heroImage = catalogData ? getHeroImage(catalogData.model.images)?.url : null;
  const years = catalogData
    ? formatProductionYears(catalogData.model.productionStartYear, catalogData.model.productionEndYear)
    : null;

  return buildPublicMetadata({
    title: `${makeName} ${modelName} Specs, Value and Listings`,
    description: [
      `Explore the ${makeName} ${modelName}`,
      years ? `(${years})` : null,
      "with specifications, price history, live inventory, maintenance intelligence, and compatible parts.",
    ].filter(Boolean).join(" "),
    path: `/make/${slug}/${modelSlug}`,
    image: heroImage,
    keywords: [`${makeName} ${modelName}`, `${modelName} price`, `${modelName} specs`, `${modelName} for sale`],
  });
}

function ModelEmptyState({
  title,
  detail,
  actionHref,
  actionLabel,
}: {
  title: string;
  detail: string;
  actionHref: string;
  actionLabel: string;
}) {
  return (
    <div className="model-intelligence-empty-state">
      <strong>{title}</strong>
      <p>{detail}</p>
      <Link href={actionHref}>{actionLabel}</Link>
    </div>
  );
}

export default async function ModelPage({ params }: ModelPageProps) {
  const { slug, modelSlug } = await params;
  const catalogData = await getPublicModelPageRecord(slug, modelSlug);

  if (!catalogData) {
    const makeExists = await publicMakeExists(slug);

    return (
      <main className="garage-page-shell auth-page-shell">
        <section className="auth-panel">
          <div className="garage-page-eyebrow">Explore</div>
          <h1>{makeExists ? "Model not found" : "Make not found"}</h1>
          <p>
            {makeExists
              ? "This model is not available in SUPERCAR DASH yet."
              : "This manufacturer is not available in SUPERCAR DASH yet."}
          </p>
        </section>
      </main>
    );
  }

  const { model, maintenanceRules } = catalogData;
  const { market, recommendedOfferContexts } = await getPublicModelPageSupportingData(model.id);
  const seenRecommendedOfferIds = new Set<string>();
  const recommendedParts = recommendedOfferContexts.filter((context) => {
    if (seenRecommendedOfferIds.has(context.offer.id)) return false;
    seenRecommendedOfferIds.add(context.offer.id);
    return true;
  }).slice(0, 4);
  const recommendedPartCards = recommendedParts.map(({ offer, modelPartComponent }) => {
    const categoryName = modelPartComponent.componentType.category.name;
    return createRecommendedPartCard({
      id: offer.id,
      href: `/out/parts/offers/${offer.id}?source=model-recommendation&componentContext=${modelPartComponent.id}`,
      title: offer.title,
      categoryLabel: categoryName,
      brandLabel: offer.brandName || modelPartComponent.componentType.name,
      imageUrl: offer.imageUrl,
      detailLabel: formatPartPrice(offer.priceCents),
      reason: null,
      ctaLabel: "View on eBay",
      ariaLabel: `View ${offer.title} on eBay`,
    });
  });
  const displayableModelImages = getDisplayableModelImages(model.images);
  const heroImage = getHeroImage(model.images);
  const galleryImages = displayableModelImages
    .filter((image) => image.url !== heroImage?.url)
    .slice(0, 5);
  const heroImageCredit = heroImage
    ? heroImage.attribution || heroImage.sourceName || heroImage.source || null
    : null;
  const heroImageCreditUrl = heroImage?.attributionUrl || heroImage?.sourceUrl || null;

  const representativeProfile = model.engineeringProfiles[0] || null;
  const specs = [
    ["Engine", model.spec?.engine],
    ["Displacement", model.spec?.displacement],
    ["Cylinders", model.spec?.cylinders],
    ["Horsepower", model.spec?.horsepower],
    ["Torque", model.spec?.torque],
    ["Transmission", model.spec?.transmission],
    ["Drivetrain", model.spec?.drivetrain],
    ["Top speed", model.spec?.topSpeed],
    ["0-60 mph", model.spec?.zeroToSixty],
    ["Weight", model.spec?.weight],
    ["Fuel Type", representativeProfile?.fuelType],
    ["Vehicle Class", representativeProfile?.vehicleClass],
    ["Aspiration", formatEngineeringLabel(representativeProfile?.aspiration)],
    ["Representative Spec Year", representativeProfile?.yearStart ? String(representativeProfile.yearStart) : null],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const modelTitle = `${model.make.name} ${model.name}`;
  const modelTitleDensity =
    model.name.length > 44
      ? "is-compact"
      : model.name.length > 32
        ? "is-long"
        : model.name.length > 20
          ? "is-medium"
          : "";
  const partsHref = `/parts?make=${encodeURIComponent(model.make.slug)}&model=${encodeURIComponent(model.slug)}`;
  const productionYears = formatProductionYears(model.productionStartYear, model.productionEndYear);
  const metadataSourceLabel = model.metadataSource || model.metadataSourceUrl || heroImageCredit || null;
  const metadataSourceHref = model.metadataSourceUrl || heroImageCreditUrl || null;
  const modelPassportFields = [
    ["Make", model.make.name],
    ["Model", model.name],
    ["Production Years", productionYears],
    ["Category", model.category],
    ["Body Style", model.bodyStyle],
    ["Production Count", formatProductionCount(model.productionCount)],
    ...specs,
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const heroMeta = [
    "Model Passport",
    model.category,
    model.bodyStyle,
  ].filter((value): value is string => Boolean(value));
  const marketView = projectMarketIntelligence(market);
  const heroStats = [
    productionYears ? ["Production Years", productionYears] : null,
    ["Horsepower", model.spec?.horsepower],
    ["0-60 MPH", model.spec?.zeroToSixty],
    ["Top Speed", model.spec?.topSpeed],
    marketView.rangeLabel ? ["Market Range", marketView.rangeLabel] : null,
  ].filter((entry): entry is [string, string] => Boolean(entry?.[1]));
  const modelFamilyItems = orderModelFamilyHistory([
    {
      id: model.id,
      name: model.name,
      years: productionYears,
      productionCount: model.productionCount,
      description: model.description,
      current: true,
    },
    ...model.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      years: formatProductionYears(variant.productionStartYear, variant.productionEndYear),
      productionCount: variant.productionCount,
      description: variant.description,
      current: false,
    })),
  ]);
  const modelPassportView = createPassportCardView({
    kind: "MODEL",
    status: model.metadataStatus === "REVIEWED" ? "Reviewed" : "Cataloged",
    logoUrl: model.make.logoUrl,
    fields: modelPassportFields,
    sourceLabel: metadataSourceLabel,
    sourceHref: metadataSourceHref,
  });
  const modelMaintenanceRules = [...maintenanceRules].sort((a, b) => {
    const priority: Record<string, number> = { REQUIRED: 1, RECOMMENDED: 2, INSPECT: 3 };
    const priorityDelta = (priority[a.priority] || 99) - (priority[b.priority] || 99);
    if (priorityDelta !== 0) return priorityDelta;
    return (a.intervalMiles || 0) - (b.intervalMiles || 0);
  });
  const modelJsonLd = {
    "@context": "https://schema.org",
    "@type": "ProductModel",
    name: modelTitle,
    description: model.description && !/catalog seed|future inventory|internal/i.test(model.description)
      ? model.description
      : `Explore ${modelTitle} specifications, market intelligence, maintenance guidance, listings, and compatible parts.`,
    url: absoluteUrl(`/make/${model.make.slug}/${model.slug}`),
    image: heroImage?.url ? [absoluteUrl(heroImage.url)] : undefined,
    brand: { "@type": "Brand", name: model.make.name },
    model: model.name,
    releaseDate: model.productionStartYear ? String(model.productionStartYear) : undefined,
  };

  return (
    <VehicleWorkspace surface="model">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(modelJsonLd) }} />
      <section className="model-intelligence-hero">
        <div className="vehicle-intelligence-hero-shade" aria-hidden="true" />
        <div className="vehicle-intelligence-hero-copy model-intelligence-hero-copy">
          <Link className="vehicle-intelligence-kicker model-back-link" href={`/make/${model.make.slug}`}>
            All {model.make.name} Models
          </Link>
          <div className="model-intelligence-make-row">
            {model.make.logoUrl ? <img src={model.make.logoUrl} alt="" loading="lazy" /> : null}
            <span>{model.make.name}</span>
          </div>
          <h1 className={modelTitleDensity} aria-label={modelTitle}>
            <span className="model-intelligence-title-make">{model.make.name}</span>
            <span className="model-intelligence-title-model">{model.name}</span>
          </h1>
          <div className="vehicle-intelligence-meta">
            {heroMeta.map((value) => (
              <span key={value}>{value}</span>
            ))}
          </div>
          {model.description ? <p>{model.description}</p> : null}
          {heroImageCredit ? (
            <small className="model-intelligence-image-credit">
              Image:{" "}
              {heroImageCreditUrl ? (
                <Link href={heroImageCreditUrl} target="_blank" rel="noreferrer">
                  {heroImageCredit}
                </Link>
              ) : (
                heroImageCredit
              )}
            </small>
          ) : null}
        </div>

        <div className="model-intelligence-hero-media">
          {heroImage ? (
            <Image
              src={heroImage.url}
              alt=""
              fill
              sizes="(max-width: 980px) 100vw, 70vw"
              style={{ objectFit: "cover" }}
              priority
              unoptimized
            />
          ) : (
            <div className="model-intelligence-hero-fallback">
              <strong>{model.make.name}</strong>
              <span>{model.name}</span>
            </div>
          )}
          {galleryImages.length > 0 ? (
            <div className="model-intelligence-image-strip" aria-label="Additional model images">
              {galleryImages.map((image, index) => {
                const sourceHref = image.attributionUrl || image.sourceUrl || null;
                const imageLabel = `${modelTitle} image ${index + 2}`;
                return sourceHref ? (
                  <Link key={image.id ?? image.url} href={sourceHref} target="_blank" rel="noreferrer" aria-label={`${imageLabel} source`}>
                    <img src={image.url} alt={imageLabel} loading="lazy" />
                  </Link>
                ) : (
                  <span key={image.id ?? image.url}>
                    <img src={image.url} alt={imageLabel} loading="lazy" />
                  </span>
                );
              })}
            </div>
          ) : null}
        </div>

        <ModelUserActions
          modelId={model.id}
          returnPath={`/make/${slug}/${modelSlug}`}
          partsHref={partsHref}
        />
      </section>

      <VehicleWorkspaceStats className="model-intelligence-stat-strip" aria-label="Model stats">
        {heroStats.map(([label, value]) => (
          <article key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </VehicleWorkspaceStats>

      <VehicleWorkspaceDashboard className="model-intelligence-dashboard">
        <div className="vehicle-intelligence-main-column">
          {model.description ? <ModelHistoryCard makeName={model.make.name} description={model.description} /> : null}

          <ModelFamilyTimeline title={modelTitle} items={modelFamilyItems} />

          <PassportCard view={modelPassportView} />

          <MarketIntelligencePanel
            modelId={model.id}
            view={marketView}
            className="model-intelligence-market-card"
            chartClassName="model-intelligence-market-chart"
            emptyState={(
              <ModelEmptyState
                title="Market data is building"
                detail="SUPERCAR DASH needs source-backed listings or sold comps before this model gets a market range."
                actionHref="/makes"
                actionLabel="Explore Models"
              />
            )}
          />

        </div>

        <aside className="vehicle-intelligence-side-column">
          <section className="vehicle-intelligence-card model-intelligence-maintenance-card">
            <div className="vehicle-intelligence-card-heading">
              <span>Maintenance Intelligence</span>
              <strong>{modelMaintenanceRules.length > 0 ? `${modelMaintenanceRules.length} rules` : "Model Guide"}</strong>
            </div>
            {modelMaintenanceRules.length > 0 ? (
              <div className="model-intelligence-rule-list">
                {modelMaintenanceRules.slice(0, 4).map((rule) => (
                  <article key={rule.id}>
                    <strong>{rule.serviceName}</strong>
                    <span>{formatMaintenanceInterval(rule.intervalMiles, rule.intervalMonths)}</span>
                    {rule.description ? <small>{rule.description}</small> : null}
                  </article>
                ))}
              </div>
            ) : (
              <ModelEmptyState
                title="No model-specific rules yet"
                detail="Claim a VIN to personalize service timing, records, and shop routing for this model."
                actionHref={`/claim/${model.id}`}
                actionLabel="Claim This Car"
              />
            )}
          </section>

          <RecommendedPartsPanel
            title="Recommended Parts"
            browseHref={partsHref}
            browseLabel="View Parts"
            items={recommendedPartCards}
            variant="MODEL"
            emptyState={(
              <ModelEmptyState
                title="Parts fitment is pending"
                detail="Open the parts store with this make and model selected to browse universal and compatible categories."
                actionHref={partsHref}
                actionLabel="View Parts Store"
              />
            )}
          />

        </aside>
      </VehicleWorkspaceDashboard>

    </VehicleWorkspace>
  );
}
