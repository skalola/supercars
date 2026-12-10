"use client";

import { useState } from "react";

const audiences = [
  { label: "Parts retailers", benefit: "Turn conversations into compatible parts baskets.", systems: ["Product catalog", "Inventory and pricing", "Commerce platform"], outcomes: ["Vehicle-specific fitment", "Parts recommendations", "Shopping carts"] },
  { label: "Repair shops", benefit: "Receive better-prepared service jobs.", systems: ["Service records", "Shop management systems", "Parts inventory"], outcomes: ["Repair requirements", "Job quotes", "Service bookings"] },
  { label: "Dealerships", benefit: "Connect vehicle history with service opportunities.", systems: ["Vehicle records", "Dealer management systems", "Service scheduling"], outcomes: ["Maintenance intelligence", "Service opportunities", "Vehicle history"] },
  { label: "Automotive platforms", benefit: "Embed automotive intelligence into existing products.", systems: ["Vehicle databases", "Business APIs", "Customer applications"], outcomes: ["Vehicle intelligence", "Structured responses", "Connected workflows"] },
];

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];

  return <div className="enterprise-integration">
    <h3>Automotive intelligence, built into your business.</h3>
    <p>Integrate the SupercarDash Agent into your existing applications, connecting automotive intelligence with authorized enterprise data and workflows.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {audiences.map(({ label }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}>{label}</button>)}
    </div>
    <div id="enterprise-integration-flow" aria-live="polite">
      <p>{audience.benefit}</p>
      <ol key={audience.label} className="enterprise-integration-flow" aria-label={`${audience.label} integration example`}>
        <li><h4>Your application</h4><ul>{audience.systems.map(system => <li key={system}>{system}</li>)}</ul></li>
        <li className="enterprise-integration-boundary"><span>Authenticated API →</span><h4>SupercarDash Agent</h4><p>Scoped permissions and tenant-isolated workspaces govern access to authorized records and operations.</p><span>→ Structured response</span></li>
        <li><h4>Back in your application</h4><ul>{audience.outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul></li>
      </ol>
    </div>
    <p className="commerce-note">Example integrations. Connect supported operations through the API and use your application to handle quotes, carts, and bookings.</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
