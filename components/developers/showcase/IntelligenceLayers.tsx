"use client";

import { useState } from "react";

const layers = [
  {
    name: "Knowledge",
    question: "What engineering information is trustworthy?",
    input: "Engineering references",
    output: "Source-linked checks",
    detail: "The knowledge graph links vehicle systems, symptoms, causes, and applicable checks.",
  },
  {
    name: "Computational",
    question: "What can be physically calculated?",
    input: "Measurements and units",
    output: "Reproducible calculations",
    detail: "The toolkit validates inputs before calculating voltage drop, converting units, or comparing pressures.",
  },
  {
    name: "Evidence",
    question: "What does the available information actually establish?",
    input: "Vehicle records and tool results",
    output: "Finding or next check",
    detail: "The planner weighs supporting and conflicting evidence before reaching a conclusion.",
  },
  {
    name: "Adaptive",
    question: "How can verified experience improve future performance?",
    input: "New findings and verified outcomes",
    output: "Updated investigation",
    detail: "New findings change the next check. Pilot workflows can reuse reviewed, published pathways where they apply.",
  },
];

export function IntelligenceLayers() {
  const [index, setIndex] = useState(0);
  const layer = layers[index];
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
      <div className="pilot-diagram-route" aria-live="polite">
        <span>{layer.input}</span>
        <span aria-hidden="true">→</span>
        <strong>{layer.output}</strong>
        <h3>{layer.question}</h3>
        <p>{layer.detail}</p>
      </div>
    </figure>
  );
}
