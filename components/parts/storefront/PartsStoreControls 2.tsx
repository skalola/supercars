/* eslint-disable @next/next/no-img-element */

import { isCleanBrandLogo } from "./presentation";
import type { PartsBrandRow, PartsGarageCarRow } from "./types";

export function BrandFilterButton({ brand, isActive, onSelect }: { brand: PartsBrandRow; isActive: boolean; onSelect: () => void }) {
  const cleanLogoUrl = isCleanBrandLogo(brand.logoUrl, brand.logoBackground, brand.logoNeedsReview) ? brand.logoUrl : null;
  return (
    <button type="button" className={`parts-brand-chip${cleanLogoUrl ? " has-logo" : ""}${isActive ? " is-active" : ""}`} onClick={onSelect} title={brand.name}>
      {cleanLogoUrl ? <img src={cleanLogoUrl} alt="" loading="lazy" /> : null}
      <span className="parts-brand-wordmark">{brand.name}</span>
    </button>
  );
}

export function CarSelector({ garageCars, activeGarageCarId, makeOptions, modelOptions, activeMakeId, activeModelId, shownCount, onGarageCarChange, onMakeChange, onModelChange }: {
  garageCars: PartsGarageCarRow[];
  activeGarageCarId: string;
  makeOptions: Array<{ id: string; name: string; count: number }>;
  modelOptions: Array<{ id: string; name: string; makeId: string; count: number }>;
  activeMakeId: string;
  activeModelId: string;
  shownCount: number;
  onGarageCarChange: (value: string) => void;
  onMakeChange: (value: string) => void;
  onModelChange: (value: string) => void;
}) {
  return (
    <div className="parts-car-selector" aria-label="Selected car filter">
      <div className="parts-car-selector-heading"><span>Selected Car</span><strong>{shownCount.toLocaleString()} parts</strong></div>
      <label className="parts-garage-car-field">
        <span>Garage Car</span>
        <select value={activeGarageCarId} onChange={(event) => onGarageCarChange(event.target.value)}>
          <option value="">{garageCars.length > 0 ? "Choose from garage" : "No garage cars yet"}</option>
          {garageCars.map((car) => <option key={car.id} value={car.id}>{car.label}{car.detail ? ` · ${car.detail}` : ""}</option>)}
        </select>
      </label>
      <label>
        <span>Make</span>
        <select value={activeMakeId} onChange={(event) => onMakeChange(event.target.value)}>
          <option value="">All Makes</option>
          {makeOptions.map((make) => <option key={make.id} value={make.id}>{make.name}</option>)}
        </select>
      </label>
      <label>
        <span>Model</span>
        <select value={activeModelId} onChange={(event) => onModelChange(event.target.value)} disabled={!activeMakeId}>
          <option value="">All Models</option>
          {modelOptions.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
        </select>
      </label>
    </div>
  );
}
