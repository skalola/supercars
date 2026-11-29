import type { Metadata } from "next";
import { isDisplayableModelImage, selectModelHeroImage } from "@/lib/model-catalog/model-display";
import { absoluteUrl, buildPublicMetadata, humanizeSlug } from "@/lib/seo";
import { projectMarketIntelligence } from "@/modules/market-intelligence/presentation/market-summary";
import { createRecommendedPartCard } from "@/modules/parts-build/presentation/recommendations";
import { getPublicModelPageRecord, getPublicModelPageSupportingData, publicMakeExists } from "./public-model-page-query";
import { createPassportCardView, orderModelFamilyHistory } from "../presentation/identity";
import { createModelHistorySummary } from "../presentation/model-history";
import { formatEngineeringLabel, formatMaintenanceInterval, formatPartPrice, formatProductionCount, formatProductionYears } from "../presentation/formatters";

export async function getModelWorkspaceMetadata(slug: string, modelSlug: string): Promise<Metadata> {
  const catalogData = await getPublicModelPageRecord(slug, modelSlug);
  const makeName = catalogData?.model.make.name || humanizeSlug(slug);
  const modelName = catalogData?.model.name || humanizeSlug(modelSlug);
  const heroImage = catalogData ? selectModelHeroImage(catalogData.model.images)?.url : null;
  const years = catalogData ? formatProductionYears(catalogData.model.productionStartYear, catalogData.model.productionEndYear) : null;
  return buildPublicMetadata({
    title: `${makeName} ${modelName} Specs, Value and Listings`,
    description: [`Explore the ${makeName} ${modelName}`, years ? `(${years})` : null, "with specifications, price history, live inventory, maintenance intelligence, and compatible parts."].filter(Boolean).join(" "),
    path: `/make/${slug}/${modelSlug}`,
    image: heroImage,
    keywords: [`${makeName} ${modelName}`, `${modelName} price`, `${modelName} specs`, `${modelName} for sale`],
  });
}

export async function loadModelWorkspace(slug: string, modelSlug: string) {
  const catalogData = await getPublicModelPageRecord(slug, modelSlug);
  if (!catalogData) return { status: "NOT_FOUND" as const, makeExists: await publicMakeExists(slug) };

  const { model, maintenanceRules } = catalogData;
  const { market, recommendedOfferContexts } = await getPublicModelPageSupportingData(model.id);
  const seenOfferIds = new Set<string>();
  const recommendedParts = recommendedOfferContexts
    .filter(({ offer }) => {
      if (seenOfferIds.has(offer.id)) return false;
      seenOfferIds.add(offer.id);
      return true;
    })
    .slice(0, 4)
    .map(({ offer, modelPartComponent }) => createRecommendedPartCard({
      id: offer.id,
      href: `/out/parts/offers/${offer.id}?source=model-recommendation&componentContext=${modelPartComponent.id}`,
      title: offer.title,
      categoryLabel: modelPartComponent.componentType.category.name,
      brandLabel: offer.brandName || modelPartComponent.componentType.name,
      imageUrl: offer.imageUrl,
      detailLabel: formatPartPrice(offer.priceCents),
      reason: null,
      ctaLabel: "View on eBay",
      ariaLabel: `View ${offer.title} on eBay`,
    }));
  const heroImage = selectModelHeroImage(model.images);
  const galleryImages = model.images.filter(isDisplayableModelImage).filter(({ url }) => url !== heroImage?.url).slice(0, 5);
  const heroImageCredit = heroImage?.attribution || heroImage?.sourceName || heroImage?.source || null;
  const heroImageCreditUrl = heroImage?.attributionUrl || heroImage?.sourceUrl || null;
  const representativeProfile = model.engineeringProfiles[0] || null;
  const specs = [
    ["Engine", representativeProfile?.engineDescription || model.spec?.engine],
    ["Displacement", representativeProfile?.displacementLiters ? `${representativeProfile.displacementLiters} L` : model.spec?.displacement],
    ["Cylinders", representativeProfile?.cylinders ? String(representativeProfile.cylinders) : model.spec?.cylinders],
    ["Horsepower", model.spec?.horsepower], ["Torque", model.spec?.torque],
    ["Transmission", representativeProfile?.transmissionDescription || model.spec?.transmission],
    ["Drivetrain", representativeProfile?.drivetrain !== "UNKNOWN" ? representativeProfile?.drivetrain : model.spec?.drivetrain],
    ["Top speed", model.spec?.topSpeed], ["0-60 mph", model.spec?.zeroToSixty], ["Weight", model.spec?.weight],
    ["Fuel Type", representativeProfile?.fuelType], ["Vehicle Class", representativeProfile?.vehicleClass],
    ["Aspiration", formatEngineeringLabel(representativeProfile?.aspiration)],
    ["Representative Spec Year", representativeProfile?.yearStart ? String(representativeProfile.yearStart) : null],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  const title = `${model.make.name} ${model.name}`;
  const productionYears = formatProductionYears(model.productionStartYear, model.productionEndYear);
  const partsHref = `/parts?make=${encodeURIComponent(model.make.slug)}&model=${encodeURIComponent(model.slug)}`;
  const marketView = projectMarketIntelligence(market);
  const maintenance = [...maintenanceRules].sort((a, b) => {
    const priority: Record<string, number> = { REQUIRED: 1, RECOMMENDED: 2, INSPECT: 3 };
    return (priority[a.priority] || 99) - (priority[b.priority] || 99) || (a.intervalMiles || 0) - (b.intervalMiles || 0);
  }).slice(0, 4).map((rule) => ({
    id: rule.id, serviceName: rule.serviceName,
    intervalLabel: formatMaintenanceInterval(rule.intervalMiles, rule.intervalMonths), description: rule.description,
  }));
  const family = orderModelFamilyHistory([
    { id: model.id, name: model.name, years: productionYears, productionCount: model.productionCount, description: model.description, current: true },
    ...model.variants.map((variant) => ({ id: variant.id, name: variant.name,
      years: formatProductionYears(variant.productionStartYear, variant.productionEndYear), productionCount: variant.productionCount,
      description: variant.description, current: false })),
  ]);
  const hasUsableHistory = Boolean(model.description && !/catalog seed|future inventory|trackers|garage|secondary tuner references|internal/i.test(model.description));
  const historySource = hasUsableHistory && (model.metadataSource || model.metadataSourceUrl)
    ? { label: model.metadataSource || "Source", href: model.metadataSourceUrl || null }
    : null;
  const technicalSources = Array.from(new Map((representativeProfile?.evidence || [])
    .filter((evidence) => /EPA|NHTSA|manufacturer|official/i.test(evidence.sourceName))
    .map((evidence) => [`${evidence.sourceName}:${evidence.sourceUrl || ""}`, {
      label: evidence.sourceName,
      href: evidence.sourceUrl || null,
    }])).values()).slice(0, 3);

  return {
    status: "READY" as const,
    view: {
      id: model.id,
      title,
      titleDensity: model.name.length > 44 ? "is-compact" : model.name.length > 32 ? "is-long" : model.name.length > 20 ? "is-medium" : "",
      make: { name: model.make.name, slug: model.make.slug, logoUrl: model.make.logoUrl },
      model: { name: model.name, slug: model.slug, description: model.description },
      hero: { image: heroImage, galleryImages, credit: heroImageCredit, creditUrl: heroImageCreditUrl },
      heroMeta: ["Model Passport", model.category, model.bodyStyle].filter((value): value is string => Boolean(value)),
      heroHighlights: [
        productionYears ? ["Production Years", productionYears] : null,
        model.spec?.horsepower ? ["Horsepower", model.spec.horsepower] : null,
        model.spec?.torque ? ["Torque", model.spec.torque] : null,
      ].filter((entry): entry is [string, string] => Boolean(entry?.[1])),
      heroStats: [
        productionYears ? ["Production Years", productionYears] : null, ["Horsepower", model.spec?.horsepower],
        ["0-60 MPH", model.spec?.zeroToSixty], ["Top Speed", model.spec?.topSpeed],
        marketView.rangeLabel ? ["Market Range", marketView.rangeLabel] : null,
      ].filter((entry): entry is [string, string] => Boolean(entry?.[1])),
      returnPath: `/make/${slug}/${modelSlug}`,
      partsHref,
      passport: createPassportCardView({
        kind: "MODEL", status: model.metadataStatus === "REVIEWED" ? "Reviewed" : "Cataloged", logoUrl: model.make.logoUrl,
        fields: [["Make", model.make.name], ["Model", model.name], ["Production Years", productionYears], ["Category", model.category],
          ["Body Style", model.bodyStyle], ["Production Count", formatProductionCount(model.productionCount)], ...specs],
        sourceLabel: model.metadataSource || model.metadataSourceUrl || heroImageCredit || null,
        sourceHref: model.metadataSourceUrl || heroImageCreditUrl || null,
      }),
      family,
      history: {
        summary: createModelHistorySummary({ title, description: model.description, family }),
        source: historySource,
      },
      technicalSpecs: specs.map(([label, value]) => ({ label, value })),
      technicalSources,
      market: marketView,
      maintenanceRuleCount: maintenanceRules.length,
      maintenance,
      recommendedParts,
      jsonLd: {
        "@context": "https://schema.org", "@type": "ProductModel", name: title,
        description: model.description && !/catalog seed|future inventory|internal/i.test(model.description) ? model.description
          : `Explore ${title} specifications, market intelligence, maintenance guidance, listings, and compatible parts.`,
        url: absoluteUrl(`/make/${model.make.slug}/${model.slug}`), image: heroImage?.url ? [absoluteUrl(heroImage.url)] : undefined,
        brand: { "@type": "Brand", name: model.make.name }, model: model.name,
        releaseDate: model.productionStartYear ? String(model.productionStartYear) : undefined,
      },
    },
  };
}

export type ModelWorkspaceView = Extract<Awaited<ReturnType<typeof loadModelWorkspace>>, { status: "READY" }>["view"];
