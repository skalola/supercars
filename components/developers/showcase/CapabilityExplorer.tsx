"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { FitmentInquiryPreview } from "../FitmentInquiryPreview";
import { DemandRecoveryDemo } from "../DemandRecoveryDemo";

const tabs = ["Parts & fitment", "Mechanical reasoning", "Vehicle identity", "Lifetime history"];
export function CapabilityExplorer({ diagnosis, identity }: { diagnosis: ReactNode; identity: ReactNode }) {
  const [index, setIndex] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const restore = () => {
      const hash = window.location.hash;
      if (hash === "#fitment-inquiry" || hash === "#demand-recovery-demo") {
        setIndex(hash === "#fitment-inquiry" ? 0 : 3);
        requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
      }
    };
    restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  return (
    <section id="capabilities" className="show-section">
      <p className="show-tag">Capability library</p>
      <h2>Explore a vehicle inquiry</h2>
      <div className="show-tabs" role="tablist" aria-label="Intelligence capabilities">
        {tabs.map((label, i) => (
          <button
            key={label}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            id={`cap-tab-${i}`}
            role="tab"
            aria-selected={index === i}
            aria-controls={`cap-panel-${i}`}
            tabIndex={index === i ? 0 : -1}
            onClick={() => setIndex(i)}
            onKeyDown={(e) => {
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? tabs.length - 1
                    : e.key === "ArrowRight"
                      ? (i + 1) % tabs.length
                      : e.key === "ArrowLeft"
                        ? (i + tabs.length - 1) % tabs.length
                        : null;
              if (next !== null) {
                e.preventDefault();
                setIndex(next);
                buttons.current[next]?.focus();
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {[<FitmentInquiryPreview key="parts" />, diagnosis, identity, <DemandRecoveryDemo key="history" />].map(
        (panel, i) => (
          <div
            className="show-tab-panel"
            key={tabs[i]}
            role="tabpanel"
            id={`cap-panel-${i}`}
            aria-labelledby={`cap-tab-${i}`}
            hidden={index !== i}
          >
            {index === i && panel}
          </div>
        ),
      )}
    </section>
  );
}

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
