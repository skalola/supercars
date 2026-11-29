"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useMemo, useRef, useState } from "react";
import type { PartsStorePage } from "@/lib/parts/storefront";
import { PartsStoreHero } from "./PartsStoreHero";
import { PartsCatalogResults } from "./storefront/PartsCatalogResults";
import { BrandFilterButton, CarSelector } from "./storefront/PartsStoreControls";
import { CategoryLineIcon } from "./storefront/CategoryLineIcon";
import { sortShopCategories } from "./storefront/presentation";
import type { PartsBrandRow, PartsCategoryRow, PartsGarageCarRow } from "./storefront/types";
import { sortCatalogLabels } from "@/lib/makes/catalog-order";

export { PART_CATEGORY_ICON_BY_SLUG } from "@/lib/parts/category-icons";
export { CategoryLineIcon } from "./storefront/CategoryLineIcon";
export type { PartsBrandRow, PartsCategoryRow, PartsGarageCarRow, PartsStorePartRow } from "./storefront/types";

type PartsStoreExplorerProps = {
  categories: PartsCategoryRow[];
  brands: PartsBrandRow[];
  initialPage: PartsStorePage;
  initialCategoryId: string;
  catalogNodeCount: number;
  garageCars: PartsGarageCarRow[];
  fitmentMakes: Array<{ id: string; name: string }>;
  fitmentModels: Array<{ id: string; name: string; makeId: string; slug: string; productionStartYear: number | null; productionEndYear: number | null }>;
  initialMakeId?: string;
  initialModelId?: string;
};

export function PartsStoreExplorer({
  categories,
  brands,
  initialPage,
  initialCategoryId,
  catalogNodeCount,
  garageCars,
  fitmentMakes,
  fitmentModels,
  initialMakeId = "",
  initialModelId = "",
}: PartsStoreExplorerProps) {
  const displayCategories = useMemo(() => sortShopCategories(categories), [categories]);
  const [activeCategoryId, setActiveCategoryId] = useState(initialCategoryId);
  const [activeBrandId, setActiveBrandId] = useState("");
  const [activeMakeId, setActiveMakeId] = useState(initialMakeId);
  const [activeModelId, setActiveModelId] = useState(initialModelId);
  const [activeGarageCarId, setActiveGarageCarId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [catalogPage, setCatalogPage] = useState(initialPage);
  const [page, setPage] = useState(initialPage.page);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const initialRequest = useRef(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (initialRequest.current) {
      initialRequest.current = false;
      return;
    }

    const controller = new AbortController();
    const params = new URLSearchParams();
    if (activeCategoryId) params.set("category", activeCategoryId);
    if (activeBrandId) params.set("brand", activeBrandId);
    if (activeMakeId) params.set("make", activeMakeId);
    if (activeModelId) params.set("model", activeModelId);
    if (debouncedSearch) params.set("q", debouncedSearch);
    params.set("page", String(page));

    setIsLoading(true);
    setLoadError("");
    fetch(`/api/parts/catalog?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load parts");
        return response.json() as Promise<PartsStorePage>;
      })
      .then((result) => {
        setCatalogPage(result);
        if (result.page !== page) setPage(result.page);
        if (activeCategoryId && !result.categoryCounts[activeCategoryId]) {
          const fallbackCategory = displayCategories.find((category) => result.categoryCounts[category.id] > 0);
          if (fallbackCategory) {
            setActiveCategoryId(fallbackCategory.id);
            setActiveBrandId("");
            setPage(1);
          }
        }
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setLoadError("Parts could not be loaded. Please try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [activeBrandId, activeCategoryId, activeMakeId, activeModelId, debouncedSearch, displayCategories, page]);

  const categoryRowsForSelectedCar = useMemo(() => {
    return displayCategories
      .map((category) => ({
        ...category,
        partCount: catalogPage.categoryCounts[category.id] ?? 0,
      }))
      .filter((category) => category.partCount > 0);
  }, [catalogPage.categoryCounts, displayCategories]);
  const categoryHasSelectedCarResults = Boolean(activeMakeId || activeModelId);
  const effectiveActiveCategoryId = categoryRowsForSelectedCar.some((category) => category.id === activeCategoryId)
    ? activeCategoryId
    : categoryRowsForSelectedCar[0]?.id ?? (categoryHasSelectedCarResults ? "__empty__" : "");
  const activeCategory = categoryRowsForSelectedCar.find((category) => category.id === effectiveActiveCategoryId) ?? categoryRowsForSelectedCar[0] ?? null;

  const visibleBrands = useMemo(() => {
    return brands
      .map((brand) => ({ ...brand, partCount: catalogPage.brandCounts[brand.id] ?? 0 }))
      .filter((brand) => brand.partCount > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [brands, catalogPage.brandCounts]);

  const makeOptions = useMemo(() => {
    return sortCatalogLabels(fitmentMakes.map((make) => ({ ...make, count: 0 })));
  }, [fitmentMakes]);

  const modelOptions = useMemo(() => {
    return sortCatalogLabels(fitmentModels
      .filter((model) => !activeMakeId || model.makeId === activeMakeId)
      .map((model) => ({ ...model, count: 0 })));
  }, [activeMakeId, fitmentModels]);

  const catalogPartCount = Object.values(catalogPage.categoryCounts).reduce((sum, count) => sum + count, 0);
  const buildProgressPercent = Math.min(98, Math.max(12, Math.round((catalogPartCount / Math.max(catalogNodeCount, 1)) * 100)));
  const buildProgressRows = displayCategories.filter((category) => category.partCount > 0).slice(0, 7);
  const activeFilterCount = [activeBrandId, activeMakeId, activeModelId].filter(Boolean).length;
  const selectedGarageCar = garageCars.find((car) => car.id === activeGarageCarId) ?? null;

  const resetFilters = () => {
    setActiveCategoryId(initialCategoryId);
    setActiveBrandId("");
    setActiveMakeId("");
    setActiveModelId("");
    setActiveGarageCarId("");
    setSearchQuery("");
    setPage(1);
  };

  return (
    <main className="parts-store-shell">
      <PartsStoreHero />

      <section className="parts-store-layout" aria-label="Parts catalog browser">
        <aside className="parts-category-panel">
          <div className="parts-panel-heading">
            <span>Category</span>
            <button type="button" onClick={resetFilters}>Reset</button>
          </div>
          <div className="parts-category-list">
            {categoryRowsForSelectedCar.map((category) => {
              const isActive = category.id === activeCategory?.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  className={`parts-category-button${isActive ? " is-active" : ""}`}
                  data-category={category.slug}
                  title={category.name}
                  onClick={() => {
                    setActiveCategoryId(category.id);
                    setActiveBrandId("");
                    setPage(1);
                  }}
                >
                  <CategoryLineIcon slug={category.slug} />
                  <span>{category.name}</span>
                  <small>{category.partCount.toLocaleString()}</small>
                </button>
              );
            })}
            {categoryRowsForSelectedCar.length === 0 ? (
              <div className="parts-category-empty-state">No part systems found for this car yet.</div>
            ) : null}
          </div>
          <button type="button" className="parts-view-all-button" onClick={resetFilters}>
            <span aria-hidden="true">▦</span>
            View All Parts
          </button>
        </aside>

        <section className="parts-results-panel">
          <div className="parts-results-header">
            <div className="parts-active-category-summary">
              <p className="garage-page-eyebrow">Selected System</p>
              <h2>{activeCategory?.name ?? "Performance Systems"}</h2>
            </div>
            <label className="parts-search-field">
              <span>Search</span>
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Part, brand, model, fitment"
              />
            </label>
          </div>

          <details className="parts-mobile-filter-drawer">
            <summary>
              <span>Filters</span>
              <strong>{activeFilterCount > 0 ? `${activeFilterCount} active` : `${catalogPage.total.toLocaleString()} results`}</strong>
            </summary>
            <div className="parts-mobile-filter-body">
              <div className="parts-mobile-filter-group">
                <div className="parts-mobile-filter-heading">
                  <span>Brand</span>
                  <button type="button" onClick={() => { setActiveBrandId(""); setPage(1); }}>All Brands</button>
                </div>
                <div className="parts-mobile-brand-list" aria-label="Mobile brand filters">
                  <button
                    type="button"
                    className={`parts-mobile-brand-chip${activeBrandId === "" ? " is-active" : ""}`}
                    onClick={() => { setActiveBrandId(""); setPage(1); }}
                  >
                    All
                  </button>
                  {visibleBrands.map((brand) => (
                    <button
                      key={brand.id}
                      type="button"
                      className={`parts-mobile-brand-chip${activeBrandId === brand.id ? " is-active" : ""}`}
                      onClick={() => { setActiveBrandId(brand.id); setPage(1); }}
                    >
                      {brand.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </details>

          <div className="parts-brand-section parts-brand-section-primary">
            <div className="parts-section-heading">
              <span>Shop By Brand</span>
              <button type="button" onClick={() => { setActiveBrandId(""); setPage(1); }}>View All Brands</button>
            </div>
            <div className="parts-brand-strip" aria-label="Brands in selected category">
              <button
                type="button"
                className={`parts-brand-chip${activeBrandId === "" ? " is-active" : ""}`}
                onClick={() => { setActiveBrandId(""); setPage(1); }}
              >
                All Brands
              </button>
              {visibleBrands.map((brand) => (
                <BrandFilterButton
                  key={brand.id}
                  brand={brand}
                  isActive={activeBrandId === brand.id}
                  onSelect={() => { setActiveBrandId(brand.id); setPage(1); }}
                />
              ))}
              {visibleBrands.length === 0 ? (
                <span className="parts-empty-chip">No brands captured in this category yet</span>
              ) : null}
            </div>
          </div>

          <div className="parts-product-toolbar">
            <div className="parts-product-tabs" aria-label="Product views">
              <button type="button" className="is-active">Featured</button>
              <button type="button">Best Sellers</button>
              <button type="button">New Arrivals</button>
            </div>
            <div className="parts-sort-control">
              <span>Sort By:</span>
              <strong>Recommended</strong>
            </div>
          </div>

          <PartsCatalogResults
            parts={catalogPage.parts}
            error={loadError}
            isLoading={isLoading}
            page={page}
            currentPage={catalogPage.page}
            totalPages={catalogPage.totalPages}
            onPrevious={() => setPage((current) => Math.max(1, current - 1))}
            onNext={() => setPage((current) => current + 1)}
          />
        </section>

        <aside className="parts-build-panel" aria-label="Parts catalog status">
          <article className={`parts-featured-build-card${selectedGarageCar?.imageUrl ? " has-selected-car" : ""}`}>
            <span>Featured Build</span>
            <div className={`parts-featured-build-image${selectedGarageCar?.imageUrl ? " has-selected-car" : ""}`}>
              {selectedGarageCar?.imageUrl ? (
                <img src={selectedGarageCar.imageUrl} alt="" loading="lazy" />
              ) : null}
            </div>
            <h3>{selectedGarageCar?.label ?? "TRACK FURY"}</h3>
            <p>{selectedGarageCar?.detail ?? "V10 inspired | RWD stance | Build-ready catalog routing."}</p>
            <CarSelector
              garageCars={garageCars}
              activeGarageCarId={activeGarageCarId}
              makeOptions={makeOptions}
              modelOptions={modelOptions}
              activeMakeId={activeMakeId}
              activeModelId={activeModelId}
              shownCount={catalogPage.total}
              onGarageCarChange={(garageCarId) => {
                setActiveGarageCarId(garageCarId);
                const garageCar = garageCars.find((car) => car.id === garageCarId);
                if (!garageCar) {
                  setActiveMakeId("");
                  setActiveModelId("");
                  setPage(1);
                  return;
                }
                setActiveMakeId(garageCar.makeId);
                setActiveModelId(garageCar.modelId);
                setPage(1);
              }}
              onMakeChange={(value) => {
                setActiveGarageCarId("");
                setActiveMakeId(value);
                setActiveModelId("");
                setPage(1);
              }}
              onModelChange={(value) => {
                setActiveGarageCarId("");
                setActiveModelId(value);
                setPage(1);
              }}
            />
          </article>
          <article className="parts-progress-card">
            <div>
              <span>Build Progress</span>
              <strong>{buildProgressPercent}%</strong>
            </div>
            <div className="parts-progress-bar" aria-hidden="true">
              <span style={{ width: `${buildProgressPercent}%` }} />
            </div>
            <ul>
              {buildProgressRows.map((category) => (
                <li key={category.id}>
                  <span>
                    <CategoryLineIcon slug={category.slug} />
                    {category.name}
                  </span>
                  <strong>{category.partCount.toLocaleString()} / {Math.max(category.partCount + 2, 3).toLocaleString()}</strong>
                </li>
              ))}
            </ul>
          </article>
          <article className="parts-disclosure-card">
            <span>Partner Links Pending</span>
            <p>SupercarDash may earn a commission when you purchase through partner links.</p>
          </article>
        </aside>
      </section>
    </main>
  );
}
