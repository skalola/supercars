"use client";

import { useState } from "react";
import { Choices } from "./Choices";

const routes = [
  {
    label: "Known rule",
    tool: "VIN + catalog check",
    verification: "Application rule and evidence agree",
    output: "Return a supported result",
    path: "tools",
  },
  {
    label: "Missing context",
    tool: "Retrieve vehicle evidence",
    verification: "A required field is missing",
    output: "Ask for the missing detail",
    path: "reasoning",
  },
  {
    label: "Conflicting evidence",
    tool: "Compare source records",
    verification: "Sources disagree",
    output: "Hold the recommendation",
    path: "reasoning",
  },
];

export function IntelligenceLayers() {
  const [index, setIndex] = useState(0);
  const route = routes[index];

  return (
    <figure className="pilot-diagram reasoning-circuit">
      <Choices name="Route an investigation" labels={routes.map(({ label }) => label)} value={index} change={setIndex} />
      <div className="reasoning-circuit-diagram" data-path={route.path} aria-live="polite">
        <div className="reasoning-node"><small>Vehicle context</small><strong>VIN · service history · catalog</strong></div>
        <div className="reasoning-connector" aria-hidden="true" />
        <div className="reasoning-node reasoning-hub"><strong>Reasoning planner</strong><small>Choose the next useful check</small></div>
        <div className="reasoning-lanes">
          <div className="reasoning-node" data-active={route.path === "tools"}>
            <strong>Automotive tools</strong>
            <small>Run a bounded calculation or rule</small>
          </div>
          <div className="reasoning-node" data-active={route.path === "reasoning"}>
            <strong>Knowledge graph + model</strong>
            <small>Retrieve context and weigh the evidence</small>
          </div>
        </div>
        <div className="reasoning-connector" aria-hidden="true" />
        <div className="reasoning-node reasoning-result">
          <small>Evidence validation · {route.tool}</small>
          <strong>{route.output}</strong>
          <span>{route.verification}</span>
        </div>
      </div>
      <figcaption>↺ New evidence feeds back into the same investigation.</figcaption>
    </figure>
  );
}
