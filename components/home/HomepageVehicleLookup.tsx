"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { MakeOption, ModelEditorOption } from "@/lib/makes/catalog";
import { fetchCatalogModels } from "@/lib/makes/client";
import { sortCatalogLabels } from "@/lib/makes/catalog-order";

type HomepageVehicleLookupProps = {
  makes: MakeOption[];
};

const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{17}$/;

export function HomepageVehicleLookup({ makes }: HomepageVehicleLookupProps) {
  const router = useRouter();
  const [vin, setVin] = useState("");
  const [makeId, setMakeId] = useState("");
  const [modelId, setModelId] = useState("");
  const [models, setModels] = useState<ModelEditorOption[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [isLookingUpVin, setIsLookingUpVin] = useState(false);
  const [error, setError] = useState("");
  const orderedMakes = useMemo(() => sortCatalogLabels(makes), [makes]);
  const orderedModels = useMemo(() => sortCatalogLabels(models), [models]);

  const selectedMake = useMemo(
    () => orderedMakes.find((make) => make.id === makeId) ?? null,
    [makeId, orderedMakes],
  );
  const selectedModel = useMemo(
    () => orderedModels.find((model) => model.id === modelId) ?? null,
    [modelId, orderedModels],
  );

  useEffect(() => {
    if (!makeId) return;

    const controller = new AbortController();
    fetchCatalogModels([makeId], controller.signal)
      .then(setModels)
      .catch((fetchError) => {
        if (controller.signal.aborted) return;
        console.error("Unable to load vehicle models", fetchError);
        setError("Models are temporarily unavailable. Try again.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingModels(false);
      });

    return () => controller.abort();
  }, [makeId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (vin) {
      if (!VIN_PATTERN.test(vin)) {
        setError("Enter a valid 17-character VIN without I, O, or Q.");
        return;
      }
      setIsLookingUpVin(true);
      try {
        const response = await fetch("/api/vin/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vin }),
        });
        const result = await response.json() as { href?: string; error?: string };
        if (!response.ok || !result.href) {
          setError(result.error || "VIN lookup failed. Try again.");
          return;
        }
        router.push(result.href);
      } catch (lookupError) {
        console.error("Unable to look up VIN", lookupError);
        setError("VIN lookup is temporarily unavailable. Try again.");
      } finally {
        setIsLookingUpVin(false);
      }
      return;
    }

    if (selectedMake && selectedModel?.slug) {
      router.push(`/make/${selectedMake.slug}/${selectedModel.slug}`);
      return;
    }

    setError("Enter a VIN or select both a make and model.");
  }

  return (
    <form className="homepage-vehicle-lookup" onSubmit={submit}>
      <div className="homepage-vehicle-lookup-heading">
        <span>Find your vehicle</span>
        <h1>Every car has a story.</h1>
        <p>Open a VIN-specific vehicle page or explore intelligence for a make and model.</p>
      </div>

      <div className="homepage-vehicle-lookup-fields">
        <label className="homepage-vehicle-lookup-vin">
          <span>VIN lookup</span>
          <input
            value={vin}
            onChange={(event) => {
              setVin(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""));
              setError("");
            }}
            placeholder="Enter 17-character VIN"
            autoComplete="off"
            inputMode="text"
            maxLength={17}
            aria-describedby="homepage-vehicle-lookup-help"
          />
        </label>

        <span className="homepage-vehicle-lookup-or" aria-hidden="true">or</span>

        <label>
          <span>Make</span>
          <select
            value={makeId}
            onChange={(event) => {
              const nextMakeId = event.target.value;
              setMakeId(nextMakeId);
              setModelId("");
              setModels([]);
              setError("");
              setIsLoadingModels(Boolean(nextMakeId));
            }}
          >
            <option value="">Select make</option>
            {orderedMakes.map((make) => <option key={make.id} value={make.id}>{make.name}</option>)}
          </select>
        </label>

        <label>
          <span>Model</span>
          <select
            value={modelId}
            onChange={(event) => {
              setModelId(event.target.value);
              setError("");
            }}
            disabled={!makeId || isLoadingModels}
          >
            <option value="">{isLoadingModels ? "Loading models..." : "Select model"}</option>
            {orderedModels.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
          </select>
        </label>

        <button type="submit" disabled={isLookingUpVin}>
          {isLookingUpVin ? "Looking up VIN..." : "View vehicle"}
        </button>
      </div>

      <div id="homepage-vehicle-lookup-help" className="homepage-vehicle-lookup-help" aria-live="polite">
        {error || "VIN takes priority when both lookup methods are completed."}
      </div>
    </form>
  );
}
