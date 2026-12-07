"use client";

import { useState } from "react";

const layers = [
  { name: "Knowledge", outcome: "Find the check that applies to the vehicle." },
  { name: "Computational", outcome: "Turn measurements into a reproducible result." },
  { name: "Evidence", outcome: "See exactly which records support the finding." },
  { name: "Adaptive", outcome: "Reassess the decision when new evidence arrives." },
] as const;

export function IntelligenceLayers() {
  const [index, setIndex] = useState(0);
  return (
    <figure className="pilot-diagram pilot-reasoning">
      <div className="pilot-diagram-entry">Reasoning planner</div>
      <div className="pilot-diagram-branches" role="group" aria-label="Explore an intelligence layer">
        {layers.map(({ name }, step) => (
          <button key={name} type="button" aria-label={`${name} intelligence`} aria-pressed={step === index} onClick={() => setIndex(step)}>
            {name}
          </button>
        ))}
      </div>

      <div className="pilot-visual-stage" aria-live="polite">
        {index === 0 && (
          <div className="pilot-knowledge-map" role="group" aria-label="Example knowledge graph">
            <strong>Slow cranking</strong>
            <ul>
              <li><span>Low battery output</span><strong>Battery voltage check</strong></li>
              <li><span>Starter circuit resistance</span><strong>Voltage-drop check</strong></li>
            </ul>
          </div>
        )}
        {index === 1 && (
          <div className="pilot-pressure-graphic" role="group" aria-label="Example pressure calculation">
            <div className="pilot-pressure-reading"><span>Measured fuel pressure</span><strong>210 kPa</strong></div>
            <div className="pilot-pressure-track" aria-hidden="true"><span /></div>
            <div className="pilot-pressure-reading"><span>Target</span><strong>310 kPa</strong></div>
            <strong className="pilot-visual-result">100 kPa below target</strong>
          </div>
        )}
        {index === 2 && (
          <dl className="pilot-evidence-graphic">
            <div><dt>Work order F-01</dt><dd>Installed package A</dd></div>
            <div><dt>Catalog rule</dt><dd>Requires package A</dd></div>
            <div><dt>Decision</dt><dd>✓ Fit supported</dd></div>
          </dl>
        )}
        {index === 3 && (
          <ol className="pilot-visual-flow" aria-label="How new evidence changes the fitment decision">
            <li><small>VIN only</small><strong>Fitment open</strong></li>
            <li><small>Work order added</small><strong>Package A verified</strong></li>
            <li><small>Catalog check rerun</small><strong>Fit supported</strong></li>
          </ol>
        )}
        <p className="pilot-visual-caption">{layers[index].outcome}</p>
      </div>
    </figure>
  );
}
