/* eslint-disable @next/next/no-img-element */

import { getProductBadge, isCleanBrandLogo } from "./presentation";
import type { PartsStorePartRow } from "./types";

function ProductCard({ part, index, detailed }: { part: PartsStorePartRow; index: number; detailed: boolean }) {
  return (
    <article className="parts-card">
      <div className="parts-card-image">
        {part.imageUrl ? <img src={part.imageUrl} alt="" loading="lazy" /> : <span>{part.categoryName}</span>}
        <span className={`parts-card-badge badge-${index % 3}`}>{getProductBadge(index)}</span>
      </div>
      <div className="parts-card-body">
        <div className="parts-card-brand">
          {isCleanBrandLogo(part.brandLogoUrl, part.brandLogoBackground, part.brandLogoNeedsReview) ? <img src={part.brandLogoUrl ?? ""} alt="" loading="lazy" /> : null}
          <span>{part.brandName}</span>
        </div>
        <h3><a href={part.detailPath}>{part.name}</a></h3>
        {detailed && part.partNumber ? <p className="parts-card-sku">Part #{part.partNumber}</p> : null}
        {detailed && part.description ? <p className="parts-card-description">{part.description}</p> : null}
        <div className="parts-card-meta">
          <span>{part.priceLabel}</span>
          {part.hpGainLabel ? <span>{part.hpGainLabel}</span> : null}
          {detailed && part.torqueGainLabel ? <span>{part.torqueGainLabel}</span> : null}
        </div>
        {detailed ? (
          <div className="parts-fitment-list parts-fitment-list-compact">
            {part.fitmentSummary ? <><span>{part.fitmentSummary}</span>{part.fitmentCount > 1 ? <span>+{part.fitmentCount - 1} fitments</span> : null}</> : <span>Universal / unscoped fitment</span>}
          </div>
        ) : null}
        <div className="parts-card-actions"><a href={part.detailPath}>View Details</a></div>
      </div>
    </article>
  );
}

export function PartsCatalogResults({ parts, error, isLoading, page, currentPage, totalPages, onPrevious, onNext }: {
  parts: PartsStorePartRow[];
  error: string;
  isLoading: boolean;
  page: number;
  currentPage: number;
  totalPages: number;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const featuredParts = parts.slice(0, 4);
  const remainingParts = parts.slice(4);
  return (
    <>
      {error ? <div className="parts-load-error" role="alert">{error}</div> : null}
      <div className={isLoading ? "parts-results-loading" : undefined} aria-busy={isLoading}>
        {parts.length === 0 ? (
          <div className="parts-empty-state"><h3>No parts captured yet</h3><p>This category is ready. Add real parts from the admin Parts tab with source URLs, fitment, and verified estimates before anything appears here.</p></div>
        ) : (
          <>
            <div className="parts-card-grid parts-card-grid-featured">{featuredParts.map((part, index) => <ProductCard key={part.id} part={part} index={index} detailed={false} />)}</div>
            <div className="parts-trust-strip" aria-label="Parts store trust indicators">
              <article><span>◇</span><strong>Premium Quality</strong><small>Top-tier parts from trusted sources.</small></article>
              <article><span>◉</span><strong>Fitment First</strong><small>Model-aware catalog matching.</small></article>
              <article><span>▱</span><strong>Source Backed</strong><small>Real products, no fake inventory.</small></article>
              <article><span>⌁</span><strong>Build Ready</strong><small>Designed around garage workflows.</small></article>
            </div>
            {remainingParts.length > 0 ? <div className="parts-card-grid parts-card-grid-secondary">{remainingParts.map((part, index) => <ProductCard key={part.id} part={part} index={index} detailed />)}</div> : null}
          </>
        )}
      </div>
      {totalPages > 1 ? (
        <nav className="parts-pagination" aria-label="Parts catalog pages">
          <button type="button" disabled={page <= 1 || isLoading} onClick={onPrevious}>Previous</button>
          <span>Page {currentPage.toLocaleString()} of {totalPages.toLocaleString()}</span>
          <button type="button" disabled={page >= totalPages || isLoading} onClick={onNext}>Next</button>
        </nav>
      ) : null}
    </>
  );
}
