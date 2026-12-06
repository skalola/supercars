"use client";

import { useState } from "react";
import Link from "next/link";
import {
  PARTS_SHADOW_RATE,
  partsShadowStatement,
} from "@/modules/enterprise-billing/domain/parts-shadow-billing";

const money = (cents: number | string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(cents) / 100);
const fields = [
  ["inquiries", "Monthly inquiries", 10000, 10000000],
  ["turns", "Operations per inquiry", 2, 20],
  ["aiPercent", "AI-backed operations (%)", 20, 100],
  ["input", "Input tokens per AI operation", 1000, 100000],
  ["output", "Output tokens per AI operation", 200, 100000],
] as const;

export function UsageEstimator() {
  const [values, setValues] = useState<string[]>(fields.map((f) => String(f[2])));
  const [setup, setSetup] = useState(false);
  const valid = values.every(
    (v, i) => /^\d+$/.test(v) && Number(v) <= fields[i][3] && (i !== 1 || Number(v) > 0),
  );
  const [inquiries, turns, share, input, output] = values.map(Number);
  const operations = valid ? inquiries * turns : 0;
  const modelCalls = valid ? Math.round((operations * share) / 100) : 0;
  const counts = {
    input: BigInt(modelCalls) * BigInt(valid ? input : 0),
    output: BigInt(modelCalls) * BigInt(valid ? output : 0),
    deterministic: BigInt(operations - modelCalls),
  };
  const bill = valid ? partsShadowStatement(counts, setup) : null;
  return (
    <div className="show-estimator">
      <form onSubmit={(e) => e.preventDefault()}>
        {fields.map(([id, label, , max], i) => (
          <label key={id}>
            {label}
            <input
              type="number"
              min={i === 1 ? 1 : 0}
              max={max}
              step={1}
              value={values[i]}
              onChange={(e) => setValues(values.map((v, n) => (i === n ? e.target.value : v)))}
            />
          </label>
        ))}
        <label className="show-check">
          <input type="checkbox" checked={setup} onChange={(e) => setSetup(e.target.checked)} />
          Include first-month setup
        </label>
      </form>
      <div className="show-statement" aria-live="polite">
        <p className="show-tag">Illustrative parts pilot</p>
        <strong>{bill ? money(bill.subtotalCents) : "—"}</strong>
        <p>Projected monthly subtotal</p>
        {bill ? (
          <>
            <dl>
              <div>
                <dt>License</dt>
                <dd>{money(bill.licenseCents)}</dd>
              </div>
              <div>
                <dt>Usage above allowance</dt>
                <dd>{money(bill.overageCents)}</dd>
              </div>
              <div>
                <dt>Setup</dt>
                <dd>{money(bill.setupCents)}</dd>
              </div>
            </dl>
            <p>
              {Number(counts.input + counts.output).toLocaleString("en-US")} metered tokens ·{" "}
              {Number(counts.deterministic).toLocaleString("en-US")} deterministic turns
            </p>
            {bill.exceedsIllustrativeCeiling && (
              <p>Above the pilot overage ceiling. Additional capacity requires agreement.</p>
            )}
          </>
        ) : (
          <p>Enter whole numbers within the field limits.</p>
        )}
        <details>
          <summary>Pricing assumptions</summary>
          <p>
            Draft rate {PARTS_SHADOW_RATE.version}. Includes{" "}
            {PARTS_SHADOW_RATE.meters.input.included.toLocaleString("en-US")} input tokens,{" "}
            {PARTS_SHADOW_RATE.meters.output.included.toLocaleString("en-US")} output tokens and{" "}
            {PARTS_SHADOW_RATE.meters.deterministic.included.toLocaleString("en-US")} deterministic turns.
            Assumes one successful call per AI operation. Actual sandbox statements use eligible settled runs.
            Provider expense is accounted for separately.
          </p>
        </details>
        <Link href="/developers/pilots">Model business value →</Link>
      </div>
    </div>
  );
}
