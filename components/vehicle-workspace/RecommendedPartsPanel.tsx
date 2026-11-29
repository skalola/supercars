/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import Link from "next/link";
import type { RecommendedPartCard } from "@/modules/parts-build/presentation/recommendations";

type RecommendedPartsPanelProps = {
  title: string;
  browseHref: string;
  browseLabel: string;
  items: RecommendedPartCard[];
  emptyState: ReactNode;
  variant: "MODEL" | "VEHICLE";
};

export function RecommendedPartsPanel({
  title,
  browseHref,
  browseLabel,
  items,
  emptyState,
  variant,
}: RecommendedPartsPanelProps) {
  return (
    <section className={`vehicle-intelligence-card${variant === "MODEL" ? " model-intelligence-parts-card" : ""}`}>
      <div className="vehicle-intelligence-card-heading">
        <span>{title}</span>
        <Link href={browseHref}>{browseLabel}</Link>
      </div>
      {items.length > 0 ? (
        <div className={variant === "MODEL" ? "model-intelligence-part-list" : "vehicle-intelligence-part-list"}>
          {items.map((item) => variant === "MODEL" ? (
            <a key={item.id} href={item.href} target="_blank" rel="sponsored noopener noreferrer" aria-label={item.ariaLabel}>
              {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <span>{item.categoryLabel}</span>}
              <div>
                <small>{item.categoryLabel} · {item.brandLabel}</small>
                <strong>{item.title}</strong>
                <em>{item.detailLabel} · {item.ctaLabel}</em>
              </div>
            </a>
          ) : (
            <a key={item.id} href={item.href} className="vehicle-intelligence-part-card-link" aria-label={item.ariaLabel} target="_blank" rel="sponsored noopener noreferrer">
              <span className="vehicle-intelligence-part-media" aria-hidden="true">
                {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <div className="vehicle-intelligence-part-placeholder">{item.categoryLabel}</div>}
              </span>
              <div>
                <span>{item.categoryLabel} · {item.brandLabel}</span>
                <strong>{item.title}</strong>
                <small>{item.detailLabel}</small>
                {item.reason ? <p className="vehicle-parts-recommendation-reason">{item.reason}</p> : null}
                <span className="vehicle-intelligence-part-cta">{item.ctaLabel}</span>
              </div>
            </a>
          ))}
        </div>
      ) : emptyState}
    </section>
  );
}
