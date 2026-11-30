"use client";

import { useEffect, useState } from "react";
import { sortCatalogLabels } from "@/lib/makes/catalog-order";
import { vehicleTrimOptions, vehicleYearOptions, type VehicleModelDetails } from "@/lib/makes/vehicle-selector-options";

type Option = { id: string; name: string };
type Loaded<T> = { value: T } | { error: true };
const endpoint = "/api/catalog/models";

export function AssistantVehicleSelector({ fitment, disabled }: { fitment: boolean; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("MODEL");
  const [makes, setMakes] = useState<Loaded<Option[]> | null>(null);
  const [models, setModels] = useState<Loaded<Option[]> | null>(null);
  const [details, setDetails] = useState<Loaded<VehicleModelDetails> | null>(null);
  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");
  const [year, setYear] = useState("");
  const [otherYear, setOtherYear] = useState("");
  const [trimId, setTrimId] = useState("");
  const [vin, setVin] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!open && !retry) return;
    return loadCatalog<Option[]>("view=makes", "makes", setMakes);
  }, [open, retry]);
  useEffect(() => {
    if (makeId) return loadCatalog<Option[]>(new URLSearchParams({ makeId }).toString(), "models", setModels);
  }, [makeId, retry]);
  useEffect(() => {
    if (modelId) return loadCatalog<VehicleModelDetails>(new URLSearchParams({ modelId }).toString(), "model", setDetails);
  }, [modelId, retry]);

  const make = value(makes)?.find(({ id }) => id === makeId);
  const model = value(models)?.find(({ id }) => id === modelId);
  const data = value(details);
  const yearOptions = data ? vehicleYearOptions(data, new Date().getFullYear() + 1) : null;
  const chosenYear = year === "other" ? otherYear : year;
  const trims = chosenYear && data ? vehicleTrimOptions(data.variants, Number(chosenYear)) : [];
  const trim = trims.find(({ id }) => id === trimId);
  const title = mode === "VIN" && vin.trim() ? `VIN · ${vin.trim().slice(-6)}` : mode === "MODEL" && model
    ? [chosenYear, make?.name, model.name, trim?.name].filter(Boolean).join(" ") : "Vehicle details";
  const error = [makes, models, details].some((result) => result && "error" in result);

  return <details className="assistant-vehicle-selector" onToggle={(event) => { if (event.currentTarget.open) setOpen(true); }}>
    <summary>{title}</summary>
    <fieldset className="assistant-vehicle" disabled={disabled}>
      <legend>Choose a vehicle or enter a VIN</legend>
      <label>Lookup method<select aria-label="Lookup method" value={mode} onChange={(event) => setMode(event.target.value)}><option value="MODEL">Make and model</option><option value="VIN">VIN</option></select></label>
      {mode === "VIN" ? <label>VIN<input name="vin" value={vin} maxLength={17} pattern="[A-HJ-NPR-Z0-9]{17}" title="Enter a 17-character VIN" autoCapitalize="characters" spellCheck={false} onChange={(event) => setVin(event.target.value.toUpperCase())} /></label>
        : <div className="assistant-vehicle-fields">
          <input type="hidden" name="make" value={make?.name ?? ""} />
          <input type="hidden" name="model" value={model?.name ?? ""} />
          <input type="hidden" name="variant" value={trim?.name ?? ""} />
          <label>Make<select aria-label="Make" value={makeId} disabled={!value(makes)} onChange={(event) => {
            setMakeId(event.target.value); setModelId(""); setYear(""); setTrimId(""); setModels(null); setDetails(null);
          }}><option value="">{makes ? "Select make" : "Loading makes…"}</option>{sortCatalogLabels(value(makes) ?? []).map(({ id, name }) => <option value={id} key={id}>{name}</option>)}</select></label>
          <label>Model<select aria-label="Model" value={modelId} disabled={!value(models)?.length} onChange={(event) => {
            setModelId(event.target.value); setYear(""); setTrimId(""); setDetails(null);
          }}><option value="">{!makeId ? "Choose make first" : !models ? "Loading models…" : value(models)?.length ? "Select model" : "No models available"}</option>{sortCatalogLabels(value(models) ?? []).map(({ id, name }) => <option value={id} key={id}>{name}</option>)}</select></label>
          <input type="hidden" name="year" value={chosenYear} />
          <label>Year<select aria-label="Year" value={year} disabled={!yearOptions} onChange={(event) => { setYear(event.target.value); setOtherYear(""); setTrimId(""); }}>
            <option value="">{!modelId ? "Choose model first" : !details ? "Loading years…" : "Select year"}</option>
            {yearOptions?.years.map((item) => <option value={item} key={item}>{item}</option>)}
            {yearOptions?.catalogBacked && <option value="other">Enter an unlisted year</option>}
          </select></label>
          <label>Trim <span className="developer-muted">(optional)</span><select aria-label="Trim (optional)" value={trimId} disabled={!trims.length} onChange={(event) => setTrimId(event.target.value)}>
            <option value="">{!chosenYear ? "Choose year first" : trims.length ? "Select trim" : "No trims listed"}</option>
            {trims.map(({ id, name, productionStartYear, productionEndYear }) => <option value={id} key={id}>{name}{productionStartYear === null && productionEndYear === null ? " (years unlisted)" : ""}</option>)}
          </select></label>
          {year === "other" && <label>Unlisted year<input type="number" required min={1886} max={new Date().getFullYear() + 1} value={otherYear} onChange={(event) => { setOtherYear(event.target.value); setTrimId(""); }} /></label>}
          {yearOptions && !yearOptions.catalogBacked && <p className="developer-muted">Catalog years are unavailable. Select the model year you know.</p>}
        </div>}
      {error && mode === "MODEL" && <p role="status">Vehicle options could not load. <button type="button" className="assistant-secondary" onClick={() => setRetry((count) => count + 1)}>Retry</button></p>}
      {fitment && <label>Confirmed configuration <span className="developer-muted">(if known)</span><input name="configuration" maxLength={300} placeholder="e.g. factory airbox" /></label>}
    </fieldset>
  </details>;
}

function value<T>(loaded: Loaded<T> | null) {
  return loaded && "value" in loaded ? loaded.value : undefined;
}

function loadCatalog<T>(query: string, field: string, update: (result: Loaded<T>) => void) {
  const controller = new AbortController();
  fetch(`${endpoint}?${query}`, { signal: controller.signal }).then(async (response) => {
    if (!response.ok) throw new Error("Catalog unavailable");
    const result = await response.json();
    if (!controller.signal.aborted) update({ value: result[field] as T });
  }).catch(() => { if (!controller.signal.aborted) update({ error: true }); });
  return () => controller.abort();
}
