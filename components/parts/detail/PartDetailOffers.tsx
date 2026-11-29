/* eslint-disable @next/next/no-img-element */

import type { PublicPartDetail } from "@/modules/parts-catalog/application/public-part-detail-query";
import { formatOfferPrice, formatProvider } from "./part-detail-formatters";

export function PartDetailOffers({ part, offers }: { part: PublicPartDetail; offers: PublicPartDetail["offers"] }) {
  const sourcePath = `/parts/${part.brand.slug}/${part.slug}`;
  return (
    <section className="part-detail-offers" aria-labelledby="marketplace-offers-title">
      <div className="part-detail-panel-heading"><span>◇</span><h2 id="marketplace-offers-title">Available Marketplace Offers</h2>{offers.length > 0 ? <em>{offers.length.toLocaleString()} live</em> : null}</div>
      {offers.length === 0 ? <p className="part-detail-muted">No verified marketplace offers are active right now. The canonical part and fitment remain available.</p> : (
        <div className="part-detail-offer-grid">{offers.map((offer) => (
          <article key={offer.id} className="part-detail-offer-card">
            <div className="part-detail-offer-media">{offer.imageUrl ? <img src={offer.imageUrl} alt="" /> : <span>{offer.provider}</span>}</div>
            <div className="part-detail-offer-copy">
              <div><span>Marketplace: {formatProvider(offer.provider)}</span><em className={`is-${offer.fitmentConfidence.toLowerCase()}`}>{["EXACT_MATCH", "HIGH_CONFIDENCE", "HIGH"].includes(offer.fitmentConfidence) ? "High-confidence fit" : "Verify fitment"}</em></div>
              <strong>{offer.title}</strong><p>Seller: {offer.sellerName || "Unavailable"}</p>
              <p>{[offer.condition, offer.genuineOemStatus === "CLAIMED" ? "Seller claims OEM/genuine" : null, offer.oemMatchType === "EXACT" ? "Exact OEM number" : null].filter(Boolean).join(" / ") || "Offer details unavailable"}</p>
              {offer.sellerFeedbackPercentage != null ? <small>{offer.sellerFeedbackPercentage.toFixed(1)}% seller feedback</small> : null}
            </div>
            <div className="part-detail-offer-action">
              <strong>{formatOfferPrice(offer.priceCents, offer.currency)}</strong>
              <a href={`/out/parts/offers/${offer.id}?source=${sourcePath}`} target="_blank" rel="nofollow sponsored">Buy on {formatProvider(offer.provider)}</a>
              <small>Verify fitment before purchase</small>
              {offer.shippingCostCents != null ? <small>Shipping {formatOfferPrice(offer.shippingCostCents, offer.shippingCurrency || offer.currency)}</small> : null}
            </div>
          </article>
        ))}</div>
      )}
      <p className="part-detail-disclosure">SupercarDash may earn a commission when you purchase through partner links.</p>
    </section>
  );
}
