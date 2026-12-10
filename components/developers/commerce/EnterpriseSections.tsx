"use client";

import { useState } from "react";

const audiences = [
  { label: "Parts retailers", icon: "◫", input: "Customer parts enquiry", systems: ["Product catalog", "Inventory", "Pricing"], output: "Compatible parts cart", detail: "Vehicle-specific recommendations", value: "Connect parts discovery to purchasing." },
  { label: "Repair shops", icon: "⚙", input: "Customer service request", systems: ["Service records", "Parts catalog", "Shop scheduling"], output: "Prepared work order", detail: "Parts requirements and job quotes", value: "Connect repair requirements to service fulfillment." },
  { label: "Dealerships", icon: "◇", input: "Vehicle record", systems: ["Vehicle history", "Dealer systems", "Maintenance records"], output: "Next service recommendation", detail: "Applicable work and service opportunities", value: "Turn vehicle history into service opportunities." },
  { label: "Automotive platforms", icon: "‹/›", input: "Existing customer application", systems: ["Business APIs", "Vehicle data", "Commerce systems"], output: "Embedded agent response", detail: "Structured responses for your application", value: "Add automotive intelligence to existing products." },
];

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];

  return <div className="enterprise-integration">
    <p>Embed vehicle, parts and service intelligence into your existing business.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {audiences.map(({ label, icon }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}>
        <span aria-hidden="true">{icon}</span> {label}
      </button>)}
    </div>
    <div id="enterprise-integration-flow" aria-live="polite">
      <ol key={audience.label} className="enterprise-integration-flow" aria-label={`${audience.label} integration example`}>
        <li><small>Your application</small><h3>{audience.input}</h3><ul>{audience.systems.map(system => <li key={system}>{system}</li>)}</ul></li>
        <li className="enterprise-integration-boundary"><span>Authenticated API</span><h3>SupercarDash Agent</h3><p>Scoped access · organization isolation</p></li>
        <li><div className="enterprise-example-output"><small>Back in your application</small><h3>{audience.output}</h3><p>{audience.detail}</p></div><p>{audience.value}</p></li>
      </ol>
    </div>
    <p className="commerce-note">Example workflows using authorized data and supported API operations.</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
