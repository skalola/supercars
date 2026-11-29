import assert from "node:assert/strict";
import test from "node:test";
import { buildEmptyMarketSummary } from "../lib/market-intelligence";

test("missing market summary rows return a stable empty result", () => {
  assert.deepEqual(buildEmptyMarketSummary("model-1"), {
    modelId: "model-1",
    range: null,
    supply: { activeListingCount: 0 },
    recentSales: {
      salesCount: 0,
      averageSalePrice: null,
      medianSalePrice: null,
      averageMileage: null,
      periodDays: 90,
    },
    askingVsSold: {
      averageAskingPrice: null,
      averageSoldPrice: null,
      difference: null,
      differencePercent: null,
    },
    trend: null,
    hasData: false,
    refreshedAt: null,
    isStale: true,
  });
});
