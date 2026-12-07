"use client";

import { useState } from "react";
import { Choices } from "./Choices";

const layers = [
  {
    label: "Knowledge intelligence",
    question: "What engineering information is trustworthy?",
    input: ["Engineering references", "Source material and vehicle configuration."],
    operation: ["Knowledge graph", "Connects systems, symptoms, causes, and applicable checks."],
    output: ["Source-linked checks", "The planner can trace each check to its evidence."],
  },
  {
    label: "Computational intelligence",
    question: "What can be physically calculated?",
    input: ["Measured readings", "Values, units, and test conditions."],
    operation: ["Engineering toolkit", "Validates inputs before calculating voltage drop, converting units, or comparing pressures."],
    output: ["Reproducible result", "A calculation the planner can interpret alongside the evidence."],
  },
  {
    label: "Evidence intelligence",
    question: "What does the available information actually establish?",
    input: ["Case evidence", "Vehicle records, observations, and tool results."],
    operation: ["Evaluate the evidence", "Check what supports or weakens each possibility and flag conflicts."],
    output: ["Finding or next check", "State what’s supported or ask for the missing detail."],
  },
  {
    label: "Adaptive intelligence",
    question: "How can verified experience improve future performance?",
    input: ["New findings", "Observations in this case and eligible verified outcomes."],
    operation: ["Update the investigation", "Reassess the case. In the pilot, reuse reviewed, published pathways where they apply."],
    output: ["A better-informed next step", "New evidence guides this decision and can inform future cases."],
  },
];

export function IntelligenceLayers() {
  const [index, setIndex] = useState(0);
  const layer = layers[index];

  return (
    <figure className="pilot-knowledge-graph">
      <Choices
        name="Intelligence layers"
        labels={layers.map(({ label }) => label)}
        value={index}
        change={setIndex}
      />
      <div className="pilot-layer-content" aria-live="polite">
        <h3>{layer.question}</h3>
        <ol className="pilot-layer-flow" aria-label="Input, operation, and result">
          {([["Input", layer.input], ["Check", layer.operation], ["Result", layer.output]] as const).map(([label, node]) => (
            <li key={label}>
              <small>{label}</small>
              <strong>{node[0]}</strong>
              <p>{node[1]}</p>
            </li>
          ))}
        </ol>
      </div>
      <figcaption>
        Tool results feed the next decision.
      </figcaption>
    </figure>
  );
}
