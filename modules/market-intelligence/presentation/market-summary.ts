export type MarketSummarySource = {
  range: {
    lowestPrice: number;
    highestPrice: number;
    averageAskingPrice: number;
  } | null;
  supply: { activeListingCount: number };
  recentSales: { salesCount: number };
  trend: { label: string } | null;
  hasData: boolean;
  refreshedAt: Date | string | null;
  isStale: boolean;
};

export type VehicleMarketAdjustment = {
  amount: number;
  reason: string;
  evidenceLabel: string;
};

export type MarketIntelligenceView = {
  status: "CURRENT" | "STALE" | "PENDING";
  statusLabel: string;
  rangeLabel: string | null;
  averageAskingLabel: string | null;
  activeListingLabel: string;
  recentSalesLabel: string;
  trendLabel: string | null;
  freshnessLabel: string;
  vehicleAdjustment: VehicleMarketAdjustment | null;
};

export function projectMarketIntelligence(
  summary: MarketSummarySource,
  vehicleAdjustment: VehicleMarketAdjustment | null = null,
): MarketIntelligenceView {
  const status = !summary.hasData ? "PENDING" : summary.isStale ? "STALE" : "CURRENT";
  const refreshedAt = toDate(summary.refreshedAt);

  return {
    status,
    statusLabel: status === "PENDING" ? "Pending" : status === "STALE" ? "Update Pending" : "Source Backed",
    rangeLabel: summary.range
      ? `${formatCurrency(summary.range.lowestPrice)} - ${formatCurrency(summary.range.highestPrice)}`
      : null,
    averageAskingLabel: summary.range ? formatCurrency(summary.range.averageAskingPrice) : null,
    activeListingLabel: summary.supply.activeListingCount.toLocaleString("en-US"),
    recentSalesLabel: summary.recentSales.salesCount.toLocaleString("en-US"),
    trendLabel: summary.trend?.label ?? null,
    freshnessLabel: refreshedAt
      ? `${summary.isStale ? "Last source refresh" : "Sources refreshed"} ${refreshedAt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          timeZone: "UTC",
        })}`
      : "Source refresh pending",
    vehicleAdjustment,
  };
}

function formatCurrency(value: number) {
  return `$${Math.round(value).toLocaleString("en-US")}`;
}

function toDate(value: Date | string | null) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
