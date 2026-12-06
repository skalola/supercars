"use client";
import { useState } from "react";
import Link from "next/link";
export function DiagnosticCases({
  cases,
}: {
  cases: { label: string; observation: string; check?: string; condition?: string; safety?: string }[];
}) {
  const [index, setIndex] = useState(0);
  const row = cases[index];
  return (
    <div className="show-example">
      <p className="show-tag">Service shop · synthetic investigation</p>
      <h3>“The engine cranks slowly.”</h3>
      <div className="show-switch" role="group" aria-label="Investigation observations">
        {cases.map((item, i) => (
          <button key={item.label} aria-pressed={i === index} onClick={() => setIndex(i)}>
            {item.label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p>{row.observation}</p>
        <h4>Next diagnostic check</h4>
        <p>{row.check ?? "Further evidence is required."}</p>
        {row.condition && (
          <details>
            <summary>Test conditions</summary>
            <p>{row.condition}</p>
            <p>{row.safety}</p>
          </details>
        )}
      </div>
      <Link href="/developers/workflows?workflow=service-shop&preview=repair">
        Explore conditional repair →
      </Link>
      <a href="/mechanic">Ask the consumer mechanic →</a>
    </div>
  );
}
