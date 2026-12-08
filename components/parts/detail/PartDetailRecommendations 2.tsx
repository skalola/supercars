/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import { getPartDetailPath } from "@/lib/parts/routes";
import type { RelatedPart } from "@/modules/parts-catalog/application/public-part-detail-query";
import {
  formatPartPrice, formatRelatedFitment, getRecommendationLabel, type RelatedContext,
} from "./part-detail-formatters";

export function PartDetailRecommendations({ parts, context }: { parts: RelatedPart[]; context: RelatedContext }) {
  return (
    <section className="part-detail-recommendations">
      <div className="part-detail-panel-heading"><span>◇</span><h2>You Might Also Like</h2></div>
      {parts.length === 0 ? <p className="part-detail-muted">No similar active parts are ready yet.</p> : (
        <div className="part-detail-related-grid">{parts.map((part) => (
          <Link key={part.id} href={getPartDetailPath(part)} className="part-detail-related-card">
            <span>{getRecommendationLabel(part, context)}</span>
            {part.imageUrl ? <img src={part.imageUrl} alt="" /> : <div>{part.category.name}</div>}
            <strong>{part.name}</strong><small>{[part.category.name, part.brand.name].join(" / ")}</small>
            <p>{formatRelatedFitment(part.compatibility, context)}</p>
            <em>{part.retailPriceCents == null ? "Offer pending" : `Reference ${formatPartPrice(part.retailPriceCents)}`}</em>
          </Link>
        ))}</div>
      )}
    </section>
  );
}
