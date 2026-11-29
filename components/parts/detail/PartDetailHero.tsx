import Link from "next/link";
import { PartDetailBuildActionsSession } from "../PartDetailBuildActionsSession";
import { PartDetailGallery } from "../PartDetailGallery";
import type { PublicPartDetail } from "@/modules/parts-catalog/application/public-part-detail-query";
import {
  buildPartGalleryImages,
  formatEnumLabel,
  formatGain,
  formatOfferPrice,
  formatPartPrice,
  formatProvider,
  getFitmentOptions,
  getInstallDots,
} from "./part-detail-formatters";
import { PartDetailStat } from "./PartDetailShared";

type Props = {
  part: PublicPartDetail;
  activeOffers: PublicPartDetail["offers"];
  trackingReady: boolean;
  hasAffiliateLink: boolean;
  hasSourceLink: boolean;
  compatibleMakeIds: string[];
  compatibleModelIds: string[];
};

export function PartDetailHero({ part, activeOffers, trackingReady, hasAffiliateLink, hasSourceLink, compatibleMakeIds, compatibleModelIds }: Props) {
  const bestOffer = activeOffers[0] ?? null;
  const priceLabel = bestOffer ? formatOfferPrice(bestOffer.priceCents, bestOffer.currency) : formatPartPrice(part.retailPriceCents);
  const priceContext = bestOffer
    ? `${formatProvider(bestOffer.provider)} / ${bestOffer.sellerName || "Marketplace seller"}`
    : part.retailPriceCents != null ? "Catalog reference price" : "No active purchase offer";
  const sourcePath = `/parts/${part.brand.slug}/${part.slug}`;
  const retailerHref = hasAffiliateLink || hasSourceLink ? `/out/parts/${part.id}?source=${sourcePath}` : null;
  const primaryOfferHref = bestOffer ? `/out/parts/offers/${bestOffer.id}?source=${sourcePath}` : null;
  const routeLabel = bestOffer ? "Marketplace Offer" : trackingReady ? "Affiliate Ready" : hasSourceLink ? "Catalog Source" : "Offer Pending";
  const routeDetail = bestOffer
    ? `${formatProvider(bestOffer.provider)} / ${bestOffer.sellerName || "Marketplace seller"}`
    : trackingReady ? part.affiliatePartner?.name || "Approved partner route"
      : hasSourceLink ? part.retailerName || part.sourceName || "Original source" : "No safe outbound URL captured";

  return (
    <section className="part-detail-hero">
      <div className="part-detail-showcase">
        <Link href="/parts" className="part-detail-back">Back To Parts Shop</Link>
        <div><div className="part-detail-title-row"><span>{part.category.name}</span><em>{part.brand.name}</em></div><h1>{part.name.toUpperCase()}</h1></div>
        <PartDetailGallery images={buildPartGalleryImages(part)} fallbackLabel={part.category.name} />
      </div>
      <aside className="part-detail-action-panel">
        <div className="part-detail-price-row">
          <div><span>{bestOffer ? "Best Available Offer" : "Reference Price"}</span><strong>{priceLabel}</strong><small>{priceContext}</small></div>
          <PartDetailStat label="Peak Power" value={formatGain(part.estimatedHpGain, "HP")} />
          <PartDetailStat label="Peak Torque" value={formatGain(part.estimatedTorqueGain, "TQ")} />
        </div>
        <PartDetailBuildActionsSession partId={part.id} partName={part.name} fitmentOptions={getFitmentOptions(part.compatibility)} compatibleMakeIds={compatibleMakeIds} compatibleModelIds={compatibleModelIds} />
        <div className="part-detail-install-mini">
          <span>Install Difficulty</span><strong>{formatEnumLabel(part.installComplexity) || "Review Needed"}</strong>
          <div aria-hidden="true">{Array.from({ length: 5 }).map((_, index) => <i key={index} className={index < getInstallDots(part.installComplexity) ? "is-filled" : ""} />)}</div>
        </div>
        <div className="part-detail-actions">
          {primaryOfferHref ? <a href={primaryOfferHref} target="_blank" rel="nofollow sponsored">View Best Offer</a>
            : retailerHref ? <a href={retailerHref} target="_blank" rel={trackingReady ? "nofollow sponsored" : "noopener noreferrer"}>View Catalog Source</a>
              : <span>Retailer pending</span>}
          {part.sourceUrl ? <a href={part.sourceUrl} target="_blank" rel="noopener noreferrer">Source</a> : null}
        </div>
        <div className={`part-detail-outbound-status${bestOffer || trackingReady ? " is-affiliate" : hasSourceLink ? " is-source" : " is-pending"}`}><span>{routeLabel}</span><strong>{routeDetail}</strong></div>
        <p className="part-detail-disclosure">SupercarDash may earn a commission when you purchase through partner links.</p>
      </aside>
    </section>
  );
}
