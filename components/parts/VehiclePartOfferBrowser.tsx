"use client";

import { useState } from "react";
import { PartOfferList, type PartOfferProduct } from "./PartOfferList";

type Pagination = { page: number; hasPrevious: boolean; hasMore: boolean };

export function VehiclePartOfferBrowser({
  makeSlug,
  modelSlug,
  partTypeSlug,
  systemSlug,
  year,
  initialProducts,
  initialPagination,
  initialProductCount,
}: {
  makeSlug: string;
  modelSlug: string;
  partTypeSlug: string;
  systemSlug: string;
  year: number | null;
  initialProducts: PartOfferProduct[];
  initialPagination: Pagination;
  initialProductCount: number;
}) {
  const [products, setProducts] = useState(initialProducts);
  const [pagination, setPagination] = useState(initialPagination);
  const [productCount, setProductCount] = useState(initialProductCount);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function changePage(page: number) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ system: systemSlug, offerPage: String(page) });
    if (year) params.set("year", String(year));
    try {
      const response = await fetch(`/api/parts/vehicles/${encodeURIComponent(makeSlug)}/${encodeURIComponent(modelSlug)}/part-types/${encodeURIComponent(partTypeSlug)}/detail?${params}`);
      const result = await response.json() as { availableAt?: PartOfferProduct[]; offerSummary?: { productCount: number; pagination: Pagination }; error?: string };
      if (!response.ok || !result.availableAt || !result.offerSummary) throw new Error(result.error || "Offers could not be loaded.");
      setProducts(result.availableAt);
      setPagination(result.offerSummary.pagination);
      setProductCount(result.offerSummary.productCount);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Offers could not be loaded.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <header><div><span>Purchase Sources</span><h2>Available At</h2></div><p>{productCount.toLocaleString()} products on page {pagination.page.toLocaleString()}</p></header>
      {error ? <div className="parts-load-error" role="alert">{error}</div> : null}
      <div aria-busy={loading} className={loading ? "parts-results-loading" : undefined}>
        {products.length === 0 ? <div className="part-type-no-offers"><strong>No qualified eBay matches right now</strong><p>We searched for this vehicle and component without finding a safe match. Availability refreshes automatically as supplier products change.</p></div> : <PartOfferList products={products} systemSlug={systemSlug} />}
      </div>
      {pagination.hasPrevious || pagination.hasMore ? <nav className="parts-pagination part-offer-pagination" aria-label="Available parts pages">
        <button type="button" disabled={!pagination.hasPrevious || loading} onClick={() => changePage(pagination.page - 1)}>Previous</button>
        <span>Page {pagination.page.toLocaleString()}</span>
        <button type="button" disabled={!pagination.hasMore || loading} onClick={() => changePage(pagination.page + 1)}>Next</button>
      </nav> : null}
    </>
  );
}
