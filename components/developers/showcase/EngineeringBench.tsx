"use client";

import { useState } from "react";
import { measureBench } from "@/app/developers/measure";
import { benchExamples } from "./bench-examples";
import { EvidenceDetails } from "./EvidenceDetails";

type Result = Awaited<ReturnType<typeof measureBench>>;

export function EngineeringBench({ initial }: { initial: Result[] }) {
  const [index, setIndex] = useState(0);
  const sample = benchExamples[index];
  return (
    <section className="show-instrument" aria-label="Engineering workbench">
      <header>
        <span className="show-tag">Engineering workbench</span>
        <span className="show-mono">2 readings</span>
      </header>
      <div className="show-switch" role="group" aria-label="Measurement system">
        {benchExamples.map((item, i) => (
          <button key={item.id} type="button" aria-pressed={i === index} onClick={() => setIndex(i)}>
            {item.label}
          </button>
        ))}
      </div>
      <Measurement key={sample.id} sample={sample} initial={initial[index]} />
    </section>
  );
}

function Measurement({ sample, initial }: { sample: (typeof benchExamples)[number]; initial: Result }) {
  const [a, setA] = useState(String(sample.a));
  const [b, setB] = useState(String(sample.b));
  const [result, setResult] = useState<Result | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function invalidate() {
    setError("");
    setResult(null);
  }
  return (
    <>
      <h2>{sample.title}</h2>
      <p className="show-muted">{sample.context}</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          invalidate();
          try {
            setResult(await measureBench(sample.id, Number(a), Number(b)));
          } catch {
            setError("The calculation is unavailable. Try again.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy}>
          <legend className="sr-only">Bench measurements</legend>
          <label>
            {sample.labelA}
            <span>
              <input
                required
                type="number"
                min="-1000000"
                max="1000000"
                step="any"
                value={a}
                onChange={(e) => {
                  setA(e.target.value);
                  invalidate();
                }}
              />
              {sample.unitA}
            </span>
          </label>
          <label>
            {sample.labelB}
            <span>
              <input
                required
                type="number"
                min="-1000000"
                max="1000000"
                step="any"
                value={b}
                onChange={(e) => {
                  setB(e.target.value);
                  invalidate();
                }}
              />
              {sample.unitB}
            </span>
          </label>
        </fieldset>
        <div className="show-readout">
          <div aria-live="polite">
            <small>{sample.quantity}</small>
            <strong>
              {result?.ok ? (
                <>
                  {result.value} <i>{result.unit}</i>
                </>
              ) : (
                "—"
              )}
            </strong>
          </div>
          <button type="submit" disabled={busy}>
            {busy ? "Calculating…" : "Calculate"}
          </button>
        </div>
      </form>
      {error || result?.ok === false ? (
        <p role="alert">{error || "These inputs are outside the formula’s applicable range."}</p>
      ) : null}
      {result?.ok && (
        <EvidenceDetails
          rows={[
            { label: "Formula", value: result.formula },
            { label: "Condition", value: result.assumption },
            {
              label: "Verification",
              value:
                "Calculated from the two supplied readings. Vehicle-specific service limits require a separate reference.",
            },
          ]}
        />
      )}
    </>
  );
}
