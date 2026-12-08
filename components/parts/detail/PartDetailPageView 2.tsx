import { isAffiliateTrackingReady, isSafeOutboundUrl } from "@/lib/parts/affiliate-tracking";
import { absoluteUrl, safeJsonLd } from "@/lib/seo";
import type { PublicPartDetail, RelatedPart } from "@/modules/parts-catalog/application/public-part-detail-query";
import { PartDetailDashboard } from "./PartDetailDashboard";
import { PartDetailHero } from "./PartDetailHero";
import { PartDetailOffers } from "./PartDetailOffers";
import { PartDetailRecommendations } from "./PartDetailRecommendations";
import { formatPartCompatibility, isPresent, unique } from "./part-detail-formatters";

export function PartDetailPageView({ part, relatedParts }: { part: PublicPartDetail; relatedParts: RelatedPart[] }) {
  const trackingReady = isAffiliateTrackingReady(part);
  const compatibleMakeIds = unique(part.compatibility.map((fitment) => fitment.makeId).filter(isPresent));
  const compatibleModelIds = unique(part.compatibility.map((fitment) => fitment.modelId).filter(isPresent));
  const activeOffers = part.offers.filter((offer) => Boolean(offer.affiliateUrl) && (!offer.expiresAt || offer.expiresAt > new Date()));
  const bestOffer = activeOffers[0] ?? null;
  const productPath = `/parts/${part.brand.slug}/${part.slug}`;
  const productJsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: part.name,
    description: part.description || undefined,
    image: part.imageUrl ? [absoluteUrl(part.imageUrl)] : undefined,
    sku: part.partNumber || part.oemPartNumber || undefined,
    brand: { "@type": "Brand", name: part.brand.name },
    category: part.category.name,
    url: absoluteUrl(productPath),
    offers: bestOffer && bestOffer.priceCents != null ? {
      "@type": "Offer",
      price: bestOffer.priceCents / 100,
      priceCurrency: bestOffer.currency,
      availability: "https://schema.org/InStock",
      url: absoluteUrl(productPath),
      seller: bestOffer.sellerName ? { "@type": "Organization", name: bestOffer.sellerName } : undefined,
    } : undefined,
  };
  const context = { categoryId: part.categoryId, brandId: part.brandId, makeIds: compatibleMakeIds, modelIds: compatibleModelIds };

  return (
    <main className="part-detail-shell">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(productJsonLd) }} />
      <PartDetailHero part={part} activeOffers={activeOffers} trackingReady={trackingReady} hasAffiliateLink={isSafeOutboundUrl(part.affiliateUrl)} hasSourceLink={isSafeOutboundUrl(part.sourceUrl)} compatibleMakeIds={compatibleMakeIds} compatibleModelIds={compatibleModelIds} />
      <PartDetailDashboard part={part} fitmentRows={part.compatibility.map(formatPartCompatibility)} trackingReady={trackingReady} />
      <PartDetailOffers part={part} offers={activeOffers} />
      <PartDetailRecommendations parts={relatedParts} context={context} />
    </main>
  );
}
