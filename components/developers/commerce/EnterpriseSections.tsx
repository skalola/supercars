"use client";

import Image from "next/image";
import { useState } from "react";

const audiences = [
  { label: "Parts retailers", icon: "◫", input: "Customer parts enquiry", systems: ["Product catalog", "Inventory", "Pricing"], output: "Compatible parts cart", detail: "Vehicle-specific recommendations", value: "Connect parts discovery to purchasing." },
  { label: "Repair shops", icon: "⚙", input: "Customer service request", systems: ["Service records", "Parts catalog", "Shop scheduling"], output: "Prepared work order", detail: "Parts requirements and job quotes", value: "Connect repair requirements to service fulfillment." },
  { label: "Dealerships", icon: "◇", input: "Vehicle record", systems: ["Vehicle history", "Dealer systems", "Maintenance records"], output: "Next service recommendation", detail: "Applicable work and service opportunities", value: "Turn vehicle history into service opportunities." },
  { label: "Automotive platforms", icon: "‹/›", input: "Existing customer application", systems: ["Business APIs", "Vehicle data", "Commerce systems"], output: "Embedded agent response", detail: "Structured responses for your application", value: "Add automotive intelligence to existing products." },
];

const outcomes = [
  <div className="ecosystem-artifact" key="cart"><Image src="/images/admin-test/parts/brake-kit-v1.png" alt="Illustrative brake kit" width={52} height={58} /><div><strong>Front brake pads</strong><small>Fitment supported in demo catalog</small><span>Draft cart · 2 packs</span></div></div>,
  <div className="ecosystem-artifact" key="report"><span className="ecosystem-symbol" aria-hidden="true">▤</span><div><strong>Front Brake Repair Report</strong><small>SCD-458-BR01 · Ready for review</small><span>Appointment draft → work order</span></div></div>,
  <div className="ecosystem-artifact" key="maintenance"><span className="ecosystem-symbol" aria-hidden="true">◴</span><div><strong>Engine air filter</strong><small>Last recorded · 30,400 mi</small><span>Next service · 35,000 mi</span></div></div>,
  <div className="ecosystem-artifact" key="application"><span className="ecosystem-symbol" aria-hidden="true">‹/›</span><div><strong>Vehicle details</strong><small>2014 Ferrari 458 Italia</small><span>Configuration · factory brakes</span></div></div>,
];

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];

  return <div className="enterprise-integration">
    <p>Connect your systems, automotive knowledge and customer workflows through one intelligent agent.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {audiences.map(({ label, icon }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}>
        <span aria-hidden="true">{icon}</span> {label}
      </button>)}
    </div>
    <div id="enterprise-integration-flow" aria-live="polite">
      <div key={audience.label} className="enterprise-ecosystem" role="group" aria-label={`${audience.label} integration example`}>
        <div className="ecosystem-context">
          <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Ferrari 458 Italia" width={360} height={240} sizes="(max-width: 760px) 80vw, 360px" />
          <small>Vehicle context · 2014 Ferrari 458 Italia</small>
          <strong>{audience.input}</strong>
          <ul>{audience.systems.map(system => <li key={system}>{system}</li>)}</ul>
        </div>
        <div className="ecosystem-agent">
          <Image src="/images/developer-mark.webp" alt="" width={48} height={48} />
          <strong>SupercarDash Agent</strong>
          <small>Authenticated API</small>
        </div>
        <div className="ecosystem-output">
          <small>Inside your application</small>
          <h3>{audience.output}</h3>
          {outcomes[selected]}
          <p>{audience.value}</p>
        </div>
      </div>
    </div>
    <p className="commerce-note">Example integrations · Scoped access to authorized data · Organization isolation</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
