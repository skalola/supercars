"use client";

import { useState } from "react";

const solutions = [
  { team: "Parts retailers", title: "Build a basket from a supported match", source: "VIN + catalog revision", decision: "Check the installed brake package", output: "Reviewable parts basket", fields: [["Application", "Configuration verified"], ["Stock", "Confirm before quoting"]] },
  { team: "Repair shops", title: "Scope the parts and consumables before quoting", source: "Technician-approved job", decision: "Resolve companion parts and quantities", output: "Draft quote for review", fields: [["Scope", "Front-axle repair"], ["Companion lines", "Quantity and hardware review"]] },
  { team: "Dealerships", title: "Plan service around the vehicle’s history", source: "Odometer + service record", decision: "Check schedule applicability", output: "Due work and missing records", fields: [["History", "Last service recorded"], ["Schedule", "Confirm applicable interval"]] },
  { team: "Distributors", title: "Prioritize the stock that a job actually needs", source: "Catalog, quantities, and inventory snapshot", decision: "Check application, pack size, and availability", output: "Supplier review list", fields: [["Application", "Evidence linked to configuration"], ["Inventory", "Review stale or missing stock"]] },
  { team: "Aftermarket manufacturers", title: "Publish applications with clear fitment boundaries", source: "Kit catalog and installer evidence", decision: "Identify changed interfaces and exclusions", output: "Catalog review queue", fields: [["Configuration", "Brake conversion recorded"], ["Review", "Confirm wheel clearance and exclusions"]] },
  { team: "Automotive technology platforms", title: "Carry evidence into your own workflow", source: "Scoped API request", decision: "Resolve identity and return evidence", output: "Versioned response with unknowns", fields: [["Environment", "Sandbox"], ["Result", "Evidence and unresolved fields"]] },
] as const;

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const solution = solutions[selected];
  return <div className="enterprise-solutions">
    <div className="commerce-controls" role="group" aria-label="Business solutions">
      {solutions.map(({ team }, index) => <button key={team} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)} data-cta={`solution_${index}`}>{team}</button>)}
    </div>
    <div className="commerce-diagram-split enterprise-solution-display" aria-live="polite">
      <div className="commerce-board enterprise-solution-preview">
        <div className="commerce-board-label"><span><i /> {solution.team}</span><span>ILLUSTRATIVE</span></div>
        <p>{solution.output}</p>
        <dl className="enterprise-record">{solution.fields.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </div>
      <div>
        <h3>{solution.title}</h3>
        <dl className="enterprise-record">
          <div><dt>Input</dt><dd>{solution.source}</dd></div>
          <div><dt>Check</dt><dd>{solution.decision}</dd></div>
          <div><dt>Output</dt><dd>{solution.output}</dd></div>
        </dl>
      </div>
    </div>
  </div>;
}
