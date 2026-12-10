"use client";

import Image from "next/image";
import { useState } from "react";

const audiences = [
  { label: "Parts retailers", icon: "◫", app: "Retail storefront", request: "Will these pads fit my 458?", systems: ["Product catalog", "Fitment records", "Inventory & pricing", "Cart"], result: "Compatible parts cart" },
  { label: "Service shops", icon: "⚙", app: "Shop management", request: "Front brake job needs a parts list.", systems: ["Technician inspection", "Service history", "Parts inventory", "Scheduling"], result: "Prepared work order" },
  { label: "Dealers & manufacturers", icon: "◇", app: "Used inventory", request: "What needs review before this car is listed?", systems: ["Dealer inventory", "Factory specs", "Maintenance history", "Inspection records"], result: "CPO assessment support" },
  { label: "Automotive platforms", icon: "‹/›", app: "Vehicle details", request: "What service does this vehicle need next?", systems: ["Vehicle data", "Business APIs", "Catalog", "Service & commerce"], result: "Embedded agent response" },
];

function RetailResult() {
  return <div className="enterprise-retail-result">
    <div className="agent-offer-header">
      <Image src="/images/admin-test/parts/brake-kit-v1.png" width={80} height={72} alt="Illustrative brake kit" />
      <div><strong>Front brake pads</strong><small>DEMO-458-PAD-A · $195 / pack</small><small>Factory carbon-ceramic application supported by catalog</small></div>
    </div>
    <div className="enterprise-result-line"><span>Draft cart · 2 packs</span><strong>$390</strong></div>
  </div>;
}

function ShopResult() {
  return <ol className="enterprise-work-order">
    <li><strong>Repair report SCD-458-BR01</strong><small>4 front pads, 2 rotors, cleaner · confirm hardware</small></li>
    <li><strong>Appointment draft</strong><small>Shop approval pending</small></li>
    <li><strong>Separate technician sign-off</strong><small>After installation, the authorized record updates service history and installed parts.</small></li>
  </ol>;
}

function InventoryResult() {
  return <div className="enterprise-inventory-result">
    <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Ferrari 458 Italia" width={400} height={220} sizes="(max-width: 760px) 80vw, 440px" />
    <strong>2014 Ferrari 458 Italia · 34,900 mi</strong>
    <dl>
      <dt>On record</dt><dd>Factory carbon-ceramic brakes · filter replaced</dd>
      <dt>Inspect / recondition</dt><dd>Air filter due at 35,000 mi · review brake record</dd>
      <dt>Evidence gap</dt><dd>Modification history incomplete</dd>
    </dl>
    <small>Manufacturer criteria and approval determine certification.</small>
  </div>;
}

function PlatformResult() {
  return <div className="enterprise-platform-result">
    <small>Customer app / Maintenance</small>
    <strong>Engine air filter · next at 35,000 mi</strong>
    <small>Based on recorded service at 30,400 mi</small>
    <dl><dt>Vehicle</dt><dd>2014 Ferrari 458 Italia</dd><dt>Response</dt><dd>Vehicle, evidence and next service</dd></dl>
  </div>;
}

const results = [<RetailResult key="retail" />, <ShopResult key="shop" />, <InventoryResult key="inventory" />, <PlatformResult key="platform" />];

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];

  return <div className="enterprise-integration">
    <p>Embed automotive intelligence into your existing systems, customer experiences and business workflows.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {audiences.map(({ label, icon }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}><span aria-hidden="true">{icon}</span> {label}</button>)}
    </div>
    <div id="enterprise-integration-flow" aria-live="polite">
      <div className="enterprise-workflow" key={audience.label} role="group" aria-label={`${audience.label} integration example`}>
        <div className="enterprise-app-bar"><span aria-hidden="true">● ● ●</span><strong>{audience.app}</strong><small>Your application</small></div>
        <div className="enterprise-workflow-body">
          <div className="enterprise-client-context">
            <strong>{audience.request}</strong>
            <ul aria-label="Connected systems">{audience.systems.map(system => <li key={system}>{system}</li>)}</ul>
          </div>
          <div className="ecosystem-agent">
            <Image src="/images/developer-mark.webp" alt="" width={36} height={36} />
            <strong>SupercarDash Agent</strong><small>Authenticated API</small>
          </div>
          <div className="enterprise-client-output"><small>Returned to {audience.app.toLowerCase()}</small><h3>{audience.result}</h3>{results[selected]}</div>
        </div>
      </div>
    </div>
    <p className="commerce-note">Example integrations · Scoped permissions · Authorized data · Organization isolation</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
