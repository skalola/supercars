"use client";

import { useState } from "react";

const knowledge = [
  ["Authorized sources", "Source intake", "Record publisher, permission, publication date and original revision.", "Provenance"],
  ["Knowledge extraction", "Structured extraction", "Capture the procedure, fitment constraint or service interval with its applicability.", "Illustrative workflow"],
  ["Verification", "Check applicability", "Compare against the original context and hold conflicting records for review.", "Evidence review"],
  ["Publication", "Versioned knowledge", "Record active revisions and withdraw superseded or invalid guidance.", "Revision and withdrawal"],
  ["Reasoning", "Deterministic first", "Use the available rules and targeted calculations. Ask when a required input is missing.", "Demonstrated checks"],
  ["Verified experience", "Review the outcome", "Capture an outcome only after qualified review establishes what worked.", "Evaluation workflow"],
  ["Reusable strategies", "Reuse a qualified strategy", "A verified strategy could skip repeated planning for an equivalent case. Recheck applicability whenever inputs or sources change.", "Qualification required"],
] as const;

export function KnowledgeLifecycle() {
  const [selected, select] = useState(4);
  const item = knowledge[selected];
  return <div className="commerce-board">
    <div className="commerce-board-label"><span><i /> Knowledge lifecycle</span><span>QUALIFICATION BY STAGE</span></div>
    <ol className="commerce-graph commerce-knowledge" aria-label="Knowledge lifecycle stages">
      {knowledge.map(([label], index) => <li key={label}><button type="button" aria-pressed={selected === index} onClick={() => select(index)}><span>0{index + 1}</span><strong>{label}</strong></button></li>)}
    </ol>
    <div className="commerce-inspector commerce-knowledge-detail" aria-live="polite">
      <span className="home-overline">{item[3]}</span><h3>{item[1]}</h3><p>{item[2]}</p>
      <p className="commerce-note">Automated publication and strategy reuse require qualification.</p>
    </div>
  </div>;
}

const ecosystem = [
  ["Vehicle owners", "Vehicle profiles and owner-provided records", 90, 80],
  ["Repair shops", "Service requirements and workshop pilot workflows", 260, 43],
  ["Parts retailers", "Parts inquiries and draft quote or cart review", 440, 80],
  ["Distributors", "Inventory and supplier feed onboarding · pilot scope", 470, 200],
  ["Dealerships", "Vehicle and service history workflows · pilot scope", 370, 284],
  ["Aftermarket manufacturers", "Catalog application validation · pilot scope", 158, 284],
  ["Commerce platforms", "Scoped API integration · partner qualification", 50, 200],
] as const;

export function CommerceEcosystem() {
  const [selected, select] = useState(2);
  return <div className="commerce-board commerce-ecosystem">
    <div className="commerce-board-label"><span><i /> Commerce ecosystem</span><span>WORKFLOW MAP</span></div>
    <div className="commerce-diagram-split">
      <svg viewBox="0 0 520 325" role="img" aria-label={`SupercarDash relationship with ${ecosystem[selected][0]}`}>
        <circle className="commerce-datum" cx="260" cy="163" r="112"/>
        {ecosystem.map(([label, , x, y], index) => <g key={label} className="commerce-ecosystem-node" data-active={selected === index} onClick={() => select(index)} aria-hidden="true">
          <path d={`M260 163L${x} ${y}`}/><circle cx={x} cy={y} r="17"/><text x={x} y={y + 4} textAnchor="middle">{index + 1}</text>
        </g>)}
        <rect x="181" y="139" width="158" height="48" rx="7"/><text x="260" y="168" textAnchor="middle">SupercarDash</text>
      </svg>
      <div className="commerce-inspector">
        <div className="commerce-controls" role="group" aria-label="Ecosystem participants">
          {ecosystem.map(([label], index) => <button key={label} type="button" aria-pressed={selected === index} onClick={() => select(index)}>{index + 1} · {label}</button>)}
        </div>
        <div className="commerce-result" aria-live="polite"><strong>{ecosystem[selected][0]}</strong><span>{ecosystem[selected][1]}</span></div>
      </div>
    </div>
    <ol className="commerce-mini-flow" aria-label="Commerce workflow">
      {["Vehicle need", "Repair objective", "Compatible parts", "Sourcing", "Service handoff", "Vehicle history"].map((stage) => <li key={stage}>{stage}</li>)}
    </ol>
    <p className="commerce-note">Partner fulfillment and writeback depend on the integration.</p>
  </div>;
}
