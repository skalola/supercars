import type { ReactNode } from "react";
import Link from "next/link";
import MarketPriceHistory from "@/components/market/MarketPriceHistory";
import type { MarketIntelligenceView } from "@/modules/market-intelligence/presentation/market-summary";

type MarketIntelligencePanelProps = {
  modelId: string;
  view: MarketIntelligenceView;
  inventoryHref?: string;
  emptyState?: ReactNode;
  variant?: "compact" | "full";
  className?: string;
  chartClassName?: string;
};

export function MarketIntelligencePanel({
  modelId,
  view,
  inventoryHref,
  emptyState,
  variant = "compact",
  className,
  chartClassName,
}: MarketIntelligencePanelProps) {
  const classes = [
    "vehicle-intelligence-card",
    "vehicle-intelligence-market-card",
    className,
  ].filter(Boolean).join(" ");

  return (
    <section className={classes} data-market-variant={variant}>
      <div className="vehicle-intelligence-card-heading">
        <span>Market Intelligence</span>
        <strong>{view.statusLabel}</strong>
      </div>
      {view.status !== "PENDING" ? (
        <>
          <div className="vehicle-intelligence-mini-stats">
            {view.rangeLabel ? (
              <article>
                <span>Market Range</span>
                <strong>{view.rangeLabel}</strong>
              </article>
            ) : null}
            {view.averageAskingLabel ? (
              <article>
                <span>Average Asking</span>
                <strong>{view.averageAskingLabel}</strong>
              </article>
            ) : null}
            <article>
              <span>Active Listings</span>
              {inventoryHref ? <Link href={inventoryHref}><strong>{view.activeListingLabel}</strong></Link> : <strong>{view.activeListingLabel}</strong>}
            </article>
            <article>
              <span>Recent Sales</span>
              <strong>{view.recentSalesLabel}</strong>
            </article>
            {variant === "full" && view.trendLabel ? (
              <article>
                <span>Price Trend</span>
                <strong>{view.trendLabel}</strong>
              </article>
            ) : null}
          </div>
          <div className={["vehicle-intelligence-market-chart", chartClassName].filter(Boolean).join(" ")}>
            <MarketPriceHistory modelId={modelId} compact={variant === "compact"} />
          </div>
          {view.vehicleAdjustment ? (
            <div className="vehicle-intelligence-source-row" aria-label="Vehicle valuation adjustment">
              <span>{view.vehicleAdjustment.reason}</span>
              <span>{view.vehicleAdjustment.amount >= 0 ? "+" : "-"}${Math.abs(view.vehicleAdjustment.amount).toLocaleString("en-US")}</span>
              <span>{view.vehicleAdjustment.evidenceLabel}</span>
            </div>
          ) : null}
          <div className="vehicle-intelligence-source-row" aria-label="Market data sources">
            <span>Known Listings</span>
            <span>Sold Comps</span>
            <span>{view.freshnessLabel}</span>
          </div>
        </>
      ) : (
        emptyState ?? <p className="vehicle-intelligence-empty">No market data available yet.</p>
      )}
    </section>
  );
}
