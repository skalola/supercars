"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { sortCatalogLabels } from "@/lib/makes/catalog-order";
import { vehicleTrimOptions, vehicleYearOptions, type VehicleModelDetails } from "@/lib/makes/vehicle-selector-options";
import "./assistant-vehicle.css";
import { vinClaimSchema } from "@/lib/validation/transaction-inputs";

type Option = { id: string; name: string; slug?: string; makeId?: string };
export type AssistantMakeOption = { name: string; slug: string };
type Identity = { make: string; model: string; year?: number; variant?: string | null; makeSlug?: string; modelSlug?: string; factoryConfigurationProof?: string };
export type AssistantVehicle = { mode: "MODEL"; make: Option; model: Option; year?: number; variant?: string; configuration?: string }
  | { mode: "VIN"; vin: string; identity: Identity; configuration?: string };

export function vehicleLabel({ make, model, year, variant }: Identity) {
  const includesMake = model.toLowerCase().startsWith(`${make.toLowerCase()} `);
  const name = [year, !includesMake && make, model].filter(Boolean).join(" ");
  return variant && !model.toLowerCase().endsWith(variant.toLowerCase()) ? `${name} · ${variant}` : name;
}

type Cache = Map<string, unknown>;
type CatalogResult<T> = { query: string; value?: T; failed?: boolean };
const endpoint = "/api/catalog/models";

export function AssistantVehicleSelector({ vehicle, onChange, disabled, fitment = false, vinAccess = "ACCOUNT", lockedMake, renderVehicleSource, presentation = "anchored",
  includeFactoryConfiguration = false }: {
  vehicle: AssistantVehicle | null;
  onChange: (value: AssistantVehicle | null) => void;
  disabled: boolean;
  fitment?: boolean;
  vinAccess?: "ACCOUNT" | "PUBLIC";
  lockedMake?: AssistantMakeOption;
  renderVehicleSource?: (close: () => void) => ReactNode;
  presentation?: "anchored" | "modal";
  includeFactoryConfiguration?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const [cache] = useState<Cache>(() => new Map());
  const label = vehicle?.mode === "VIN" ? vehicleLabel(vehicle.identity)
    : vehicle ? vehicleLabel({ ...vehicle, make: vehicle.make.name, model: vehicle.model.name }) : "Add vehicle";

  function close() {
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return <div className="assistant-vehicle-selector">
    <button ref={trigger} type="button" className="assistant-secondary" disabled={disabled} aria-haspopup="dialog" aria-expanded={open}
      aria-label={vehicle ? `Edit vehicle: ${label}` : undefined} onClick={() => setOpen(true)}>
      <span aria-hidden="true">🚗</span> {vehicle ? label : lockedMake ? `Choose ${lockedMake.name} model` : label}
    </button>
    {vehicle && <button type="button" className="assistant-vehicle-clear" aria-label="Clear vehicle" disabled={disabled} onClick={() => {
      onChange(null);
      requestAnimationFrame(() => trigger.current?.focus());
    }}>×</button>}
    {open && <VehiclePanel active={vehicle} fitment={fitment} vinAccess={vinAccess} lockedMake={lockedMake} trigger={trigger} cache={cache} onClose={close} renderVehicleSource={renderVehicleSource} presentation={presentation}
      includeFactoryConfiguration={includeFactoryConfiguration}
      onApply={(selection) => { onChange(selection); close(); }} />}
  </div>;
}

function VehiclePanel({ active, trigger, cache, fitment, vinAccess, lockedMake, onClose, onApply, renderVehicleSource, presentation, includeFactoryConfiguration }: {
  active: AssistantVehicle | null; trigger: RefObject<HTMLButtonElement | null>; cache: Cache; fitment: boolean; vinAccess: "ACCOUNT" | "PUBLIC";
  onClose: () => void; onApply: (selection: AssistantVehicle) => void;
  lockedMake?: AssistantMakeOption;
  renderVehicleSource?: (close: () => void) => ReactNode;
  presentation: "anchored" | "modal";
  includeFactoryConfiguration: boolean;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const makeInput = useRef<HTMLInputElement>(null);
  const modelInput = useRef<HTMLInputElement>(null);
  const yearInput = useRef<HTMLInputElement>(null);
  const vinInput = useRef<HTMLInputElement>(null);
  const lookup = useRef<AbortController | null>(null);
  const focusNext = useRef<"model" | "year" | null>(null);
  const manual = active?.mode === "MODEL" ? active : null;
  const [mode, setMode] = useState<"MODEL" | "VIN">(active?.mode ?? "MODEL");
  const [make, setMake] = useState<Option | null>(manual?.make ?? null);
  const [model, setModel] = useState<Option | null>(manual?.model ?? null);
  const [year, setYear] = useState(manual?.year);
  const [manualYear, setManualYear] = useState(false);
  const [enteredYear, setEnteredYear] = useState("");
  const [variant, setVariant] = useState(manual?.variant ?? "");
  const [configuration, setConfiguration] = useState(active?.configuration ?? "");
  const [vin, setVin] = useState(active?.mode === "VIN" ? active.vin : "");
  const [decoded, setDecoded] = useState(active?.mode === "VIN" ? active.identity : null);
  const [vinError, setVinError] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [retry, setRetry] = useState(0);
  const makes = useCatalog<Option[]>(cache, mode === "MODEL" && !lockedMake ? "view=makes" : "", "makes", retry);
  const modelQuery = lockedMake ? new URLSearchParams({ makeSlug: lockedMake.slug }).toString()
    : make ? new URLSearchParams({ makeId: make.id }).toString() : "";
  const models = useCatalog<Option[]>(cache, mode === "MODEL" ? modelQuery : "", "models", retry);
  const details = useCatalog<VehicleModelDetails>(cache, mode === "MODEL" && model ? new URLSearchParams({ modelId: model.id }).toString() : "", "model", retry);
  const years = details.value && vehicleYearOptions(details.value, new Date().getFullYear() + 1);
  const usingEnteredYear = manualYear || Boolean(years && !years.catalogBacked);
  const numericYear = Number(enteredYear);
  const chosenYear = usingEnteredYear && enteredYear ? numericYear : year;
  const validYear = chosenYear === undefined || (Number.isInteger(chosenYear) && chosenYear >= 1886 && chosenYear <= new Date().getFullYear() + 1);
  const trims = details.value && chosenYear && validYear ? vehicleTrimOptions(details.value.variants, chosenYear) : [];
  const loadFailed = makes.failed || models.failed || details.failed;
  const parsedVin = vinClaimSchema.safeParse(vin);

  useEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    function position() {
      if (!panel) return;
      const viewport = window.visualViewport;
      panel.style.setProperty("--vehicle-keyboard", `${Math.max(0, window.innerHeight - (viewport?.height ?? window.innerHeight) - (viewport?.offsetTop ?? 0))}px`);
      panel.style.setProperty("--vehicle-viewport", `${viewport?.height ?? window.innerHeight}px`);
      if (presentation === "modal") return;
      const anchor = trigger.current?.getBoundingClientRect();
      if (!anchor) return;
      panel.style.setProperty("--vehicle-left", `${Math.max(12, Math.min(anchor.left, window.innerWidth - panel.offsetWidth - 12))}px`);
      const below = window.innerHeight - anchor.bottom;
      const placeBelow = below > anchor.top;
      panel.style.setProperty("--vehicle-top", placeBelow ? `${anchor.bottom + 6}px` : "auto");
      panel.style.setProperty("--vehicle-bottom", placeBelow ? "auto" : `${Math.max(12, window.innerHeight - anchor.top + 6)}px`);
      panel.style.setProperty("--vehicle-space", `${Math.max(0, (placeBelow ? below : anchor.top) - 16)}px`);
    }
    panel.showModal();
    position();
    window.addEventListener("resize", position);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      panel.close();
      window.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
      lookup.current?.abort();
    };
  }, [presentation, trigger]);

  useEffect(() => {
    if (focusNext.current === "model" && models.value?.length && modelInput.current) {
      modelInput.current.focus();
      focusNext.current = null;
    } else if (focusNext.current === "year" && details.value && yearInput.current) {
      yearInput.current.focus();
      focusNext.current = null;
    }
  }, [models.value, details.value]);

  function switchMode(next: "MODEL" | "VIN") {
    if (next === mode) return;
    lookup.current?.abort();
    setLookingUp(false);
    setConfiguration("");
    focusNext.current = null;
    setMode(next);
    requestAnimationFrame(() => (next === "VIN" ? vinInput : lockedMake ? modelInput : makeInput).current?.focus());
  }

  async function decode() {
    if (decoded) return;
    if (!parsedVin.success) {
      setVinError("Enter a valid 17-character VIN. VINs cannot contain I, O or Q.");
      return;
    }
    lookup.current?.abort();
    const controller = new AbortController();
    lookup.current = controller;
    setVin(parsedVin.data);
    setVinError("");
    setDecoded(null);
    setLookingUp(true);
    try {
      const response = vinAccess === "PUBLIC"
        ? await fetch("/api/vin/lookup", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vin: parsedVin.data, identityOnly: true, ...(includeFactoryConfiguration ? { includeFactoryConfiguration: true } : {}) }), signal: controller.signal,
        })
        : await fetch("/api/account/enterprise-parts-enquiries/vehicle", { method: "POST", body: parsedVin.data, signal: controller.signal });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setVinError(result.error ?? "VIN lookup is temporarily unavailable.");
        return;
      }
      if (lockedMake && result.makeSlug !== lockedMake.slug) {
        setVinError(`This VIN could not be matched to a ${lockedMake.name} catalog model. Choose a model instead.`);
        return;
      }
      setDecoded(result);
    } catch {
      if (!controller.signal.aborted) setVinError("VIN lookup is temporarily unavailable.");
    } finally {
      if (!controller.signal.aborted) setLookingUp(false);
    }
  }

  const confirmedConfiguration = fitment ? configuration.trim() || undefined : undefined;
  const selectedMake = lockedMake && model?.makeId ? { ...lockedMake, id: model.makeId } : make;
  const selection: AssistantVehicle | null = mode === "MODEL"
    ? selectedMake && model && validYear ? { mode, make: selectedMake, model, year: chosenYear, variant: variant || undefined, configuration: confirmedConfiguration } : null
    : decoded && parsedVin.success ? { mode, vin: parsedVin.data, identity: decoded, configuration: confirmedConfiguration } : null;

  return <dialog ref={dialog} className="assistant-vehicle-panel" data-presentation={presentation} aria-labelledby={titleId}
    onCancel={(event) => { event.preventDefault(); onClose(); }}
    onPointerDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
    onClick={(event) => { if (pressedBackdrop.current && event.target === event.currentTarget) onClose(); }}>
    <div className="assistant-vehicle-frame">
      <header><h2 id={titleId}>Vehicle</h2><button type="button" autoFocus onClick={onClose}>Close</button></header>
      <div className="assistant-vehicle-paths" role="group" aria-label="Vehicle selection method">
        <button type="button" aria-pressed={mode === "MODEL"} onClick={() => switchMode("MODEL")}>Choose vehicle</button>
        <button type="button" aria-pressed={mode === "VIN"} onClick={() => switchMode("VIN")}>Paste VIN</button>
      </div>
      <div className="assistant-vehicle-body">
        {renderVehicleSource?.(onClose)}
        {mode === "MODEL" ? <>
          {lockedMake ? <p className="assistant-vehicle-field">Make <strong>{lockedMake.name}</strong></p> : makes.value?.length ? <SearchChoice label="Make" options={sortCatalogLabels(makes.value)} selected={make} inputRef={makeInput} onChoose={(option) => {
            if (option.id === make?.id) return;
            focusNext.current = "model";
            setMake(option); setModel(null); setYear(undefined); setManualYear(false); setEnteredYear(""); setVariant(""); setConfiguration("");
          }} /> : !makes.failed && <p role="status">Loading makes…</p>}
          {modelQuery && (models.value?.length ? <SearchChoice label="Model" key={lockedMake?.slug ?? make?.id} options={sortCatalogLabels(models.value)} selected={model} inputRef={modelInput} onChoose={(option) => {
            if (option.id === model?.id) return;
            focusNext.current = "year";
            setModel(option); setYear(undefined); setManualYear(false); setEnteredYear(""); setVariant(""); setConfiguration("");
          }} /> : !models.failed && <p role="status">{models.value ? "No models are listed for this make." : "Loading models…"}</p>)}
          {model && (years ? <>
            {usingEnteredYear ? <label className="assistant-vehicle-field">Year (if known)
              <input ref={yearInput} inputMode="numeric" maxLength={4} value={enteredYear || (year ? String(year) : "")}
                aria-invalid={!validYear} onChange={(event) => {
                  setYear(undefined); setEnteredYear(event.target.value); setVariant(""); setConfiguration("");
                }} />
            </label> : <SearchChoice label="Year (if known)" key={model.id}
              options={years.years.map((item) => ({ id: String(item), name: String(item) }))}
              selected={year ? { id: String(year), name: String(year) } : null} inputRef={yearInput}
              onChoose={(option) => {
                if (Number(option.id) === year) return;
                setYear(Number(option.id)); setVariant(""); setConfiguration("");
              }}
              onClear={() => { setYear(undefined); setVariant(""); setConfiguration(""); }} />}
            {years.catalogBacked && <button type="button" className="assistant-vehicle-year-link" onClick={() => {
              setManualYear(!manualYear); setEnteredYear(""); setYear(undefined); setVariant(""); setConfiguration("");
              requestAnimationFrame(() => yearInput.current?.focus());
            }}>{manualYear ? "Use catalog years" : "Enter an unlisted year"}</button>}
            {!validYear && <p role="alert">Enter a valid vehicle year.</p>}
          </> : !details.failed && <p role="status">Loading model years…</p>)}
          {loadFailed && <p role="status">Vehicle options could not load. <button type="button" className="assistant-secondary" onClick={() => setRetry((count) => count + 1)}>Retry</button></p>}
        </> : <>
          <label className="assistant-vehicle-field">VIN
            <input ref={vinInput} value={vin} placeholder="17-character VIN" autoCapitalize="characters" spellCheck={false} maxLength={64}
              onChange={(event) => {
                lookup.current?.abort();
                setVin(event.target.value.toUpperCase()); setDecoded(null); setVinError(""); setLookingUp(false); setConfiguration("");
              }} onKeyDown={(event) => {
                if (event.key === "Enter") { event.preventDefault(); if (!lookingUp) void decode(); }
              }} />
          </label>
          {!decoded && <button type="button" className="assistant-secondary" disabled={lookingUp} onClick={() => void decode()}>{lookingUp ? "Looking up…" : "Look up"}</button>}
          {vinError && <p role="alert">{vinError} <button type="button" className="assistant-secondary" onClick={() => switchMode("MODEL")}>Choose vehicle</button></p>}
          {decoded && <p role="status" className="assistant-vehicle-decoded">{vehicleLabel(decoded)} · VIN ending {vin.slice(-6)}</p>}
        </>}
        {(trims.length > 0 && mode === "MODEL" || fitment && selection) && <details className="assistant-vehicle-more">
          <summary>More vehicle details</summary>
          {mode === "MODEL" && trims.length > 0 && <label className="assistant-vehicle-field">Trim
            <select aria-label="Trim" value={variant} onChange={(event) => { setVariant(event.target.value); setConfiguration(""); }}>
              <option value="">Not sure</option>{trims.map(({ id, name }) => <option value={name} key={id}>{name}</option>)}
            </select>
          </label>}
          {fitment && selection && <label className="assistant-vehicle-field">Confirmed configuration (if known)
            <input maxLength={300} value={configuration} onChange={(event) => setConfiguration(event.target.value)} placeholder="Enter the confirmed application detail" />
          </label>}
        </details>}
      </div>
      <footer><button type="button" className="assistant-vehicle-apply" disabled={!selection} onClick={() => { if (selection) onApply(selection); }}>Use vehicle</button></footer>
    </div>
  </dialog>;
}

function SearchChoice({ label, options, selected, inputRef, onChoose, onClear }: {
  label: string; options: Option[]; selected: Option | null; inputRef: RefObject<HTMLInputElement | null>;
  onChoose: (option: Option) => void; onClear?: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [active, setActive] = useState(0);
  const matches = options.filter(({ name }) => name.toLowerCase().includes(query.trim().toLowerCase()));
  function choose(option: Option) {
    onChoose(option);
    setQuery("");
    setExpanded(false);
    setActive(0);
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setExpanded(true);
      const next = expanded ? Math.max(0, Math.min(matches.length - 1, active + (event.key === "ArrowDown" ? 1 : -1))) : 0;
      setActive(next);
      requestAnimationFrame(() => document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: "nearest" }));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (expanded && matches[active]) choose(matches[active]);
    } else if (event.key === "Escape" && expanded) {
      event.preventDefault();
      event.stopPropagation();
      setExpanded(false);
      setQuery("");
    }
  }
  return <div className="assistant-vehicle-choice">
    <label className="assistant-vehicle-field">{label}
      <input ref={inputRef} role="combobox" aria-autocomplete="list" aria-controls={`${id}-choices`} aria-expanded={expanded}
        aria-activedescendant={expanded && matches[active] ? `${id}-${active}` : undefined}
        value={expanded ? query : selected?.name ?? ""} placeholder={selected?.name ?? `Search ${label.split(" ")[0].toLowerCase()}`}
        onFocus={() => { if (!selected) setExpanded(true); }}
        onClick={() => setExpanded(true)}
        onBlur={() => { setExpanded(false); setQuery(""); }}
        onChange={(event) => { setQuery(event.target.value); setExpanded(true); setActive(0); }}
        onKeyDown={keyDown} />
    </label>
    {onClear && selected && <button type="button" onClick={onClear}>Clear year</button>}
    <ul id={`${id}-choices`} role="listbox" aria-label={label} hidden={!expanded}>
      {expanded && matches.map((option, index) => <li role="option" key={option.id} id={`${id}-${index}`}
        aria-selected={selected?.id === option.id} data-active={active === index}
        onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}>{option.name}</li>)}
    </ul>
    {expanded && !matches.length && <p role="status">No matching choices.</p>}
  </div>;
}

function useCatalog<T>(cache: Cache, query: string, field: string, retry: number): Omit<CatalogResult<T>, "query"> {
  const [result, setResult] = useState<CatalogResult<T> | null>(null);
  useEffect(() => {
    if (!query || cache.has(query)) return;
    const controller = new AbortController();
    fetch(`${endpoint}?${query}`, { signal: controller.signal }).then(async (response) => {
      if (!response.ok) throw new Error("Catalog unavailable");
      const data = await response.json();
      if (controller.signal.aborted) return;
      cache.set(query, data[field]);
      setResult({ query, value: data[field] });
    }).catch(() => { if (!controller.signal.aborted) setResult({ query, failed: true }); });
    return () => controller.abort();
  }, [cache, query, field, retry]);

  if (!query) return {};
  return cache.has(query) ? { value: cache.get(query) as T } : result?.query === query ? result : {};
}
