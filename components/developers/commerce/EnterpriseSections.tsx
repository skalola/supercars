"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { demoPadOffers, PadIllustration, PadOfferDetails } from "./ProductReplay";

const audiences = [
  { label: "Parts retailers", icon: "◫", systems: ["Storefront", "Parts catalog / PIM", "Fitment records", "Inventory & pricing", "Cart"] },
  { label: "Service shops", icon: "⚙", systems: ["Shop management", "Technician inspection", "Service history", "Catalog & inventory", "Quotes & scheduling"] },
  { label: "Dealers & manufacturers", icon: "◇", systems: ["Dealer inventory", "OEM specs", "Maintenance records", "Inspection evidence", "Reconditioning"] },
  { label: "Automotive platforms", icon: "‹/›", systems: ["Customer application", "Vehicle database", "Business APIs", "Parts catalogs", "Service & commerce"] },
];

function ClientApp({ name, children }: { name: string; children: ReactNode }) {
  return <div className="enterprise-client-app">
    <header><span aria-hidden="true">● ● ●</span><strong>{name}</strong><small>Client application</small></header>
    <div>{children}</div>
  </div>;
}

function RetailCanvas() {
  const [selected, setSelected] = useState(0);
  const [added, setAdded] = useState(false);
  const offer = demoPadOffers[selected];
  return <ClientApp name="Retail storefront">
    <div className="canvas-store-head"><div><strong>Find pads for my 458</strong><small>2014 Ferrari 458 Italia · Recorded factory carbon-ceramic brakes</small></div>
      <span className="canvas-puck">Cart · {added && offer ? offer.packages : 0} packs</span></div>
    <div className="canvas-offers agent-offer-gallery">{demoPadOffers.map((item, index) =>
      <article key={item.reference} data-selected={index === selected}>
        <PadIllustration alternative={index === 1} /><PadOfferDetails offer={item} />
        <button className="agent-action" type="button" aria-pressed={index === selected} onClick={() => { setSelected(index); setAdded(false); }}>Select {item.classification}</button>
      </article>)}</div>
    <div className="canvas-action-line"><button type="button" className="agent-action" data-action="cart" disabled={added || !offer} onClick={() => setAdded(true)}>Add to storefront cart</button>
      <div role="status"><strong>Compatible parts cart</strong>{added && offer && <span> · {offer.reference} · ${(offer.total / 100).toFixed(2)}</span>}</div></div>
  </ClientApp>;
}

function ShopCanvas() {
  const [signed, setSigned] = useState(false);
  return <ClientApp name="Shop management">
    <div className="canvas-shop">
      <div className="canvas-service-bay"><Image src="/images/garage-home-hero.png" width={360} height={200} alt="Illustrative service bay with a Ferrari" sizes="(max-width: 760px) 85vw, 420px" />
        <div><small>Technician finding</small><strong>Front pads and rotors need replacement</strong></div></div>
      <div className="canvas-work-order">
        <strong>Prepared work order</strong><small>Repair report SCD-458-BR01 · Ready for review</small>
        <dl><dt>Front pads</dt><dd>4</dd><dt>Front rotors</dt><dd>2</dd><dt>Consumables</dt><dd>Cleaner</dd><dt>Hardware</dt><dd>Confirm with technician</dd></dl>
        <small>Appointment draft · awaiting shop approval</small>
      </div>
    </div>
    <div className="canvas-action-line canvas-signoff">
      <button className="agent-action" type="button" disabled={signed} onClick={() => setSigned(true)}>Demonstrate technician sign-off</button>
      <div role="status"><strong>{signed ? "Vehicle record updated" : "Separate technician sign-off required"}</strong><small>{signed ? "Service log and installed-component record now show the completed front brake work." : "Completion evidence updates service history and installed components."}</small></div>
    </div>
  </ClientApp>;
}

function InventoryCanvas() {
  const [buyerView, setBuyerView] = useState(false);
  return <ClientApp name="Used vehicle inventory">
    <div className="canvas-inventory">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Ferrari 458 Italia" width={480} height={260} sizes="(max-width: 760px) 85vw, 480px" />
      <div><small>CPO assessment support</small><h3>2014 Ferrari 458 Italia</h3><small>{fitmentFixture.vehicle.vinLabel} · 34,900 mi</small>
        <dl className="canvas-evidence">
          <dt>Recorded</dt><dd>4.5L V8 · factory carbon-ceramic configuration · filter replaced at 30,400 mi</dd>
          <dt>Outstanding</dt><dd>Air filter due at 35,000 mi · reconcile front brake inspection and installed parts</dd>
          <dt>Evidence gap</dt><dd>Modification history incomplete</dd>
        </dl>
      </div>
    </div>
    <div className="canvas-action-line"><button className="agent-action" type="button" aria-expanded={buyerView} onClick={() => setBuyerView(value => !value)}>Buyer summary</button>
      <small>{buyerView ? "Recorded filter service and upcoming maintenance. Confirm modifications during inspection." : "Manufacturer criteria and approval determine certification."}</small></div>
  </ClientApp>;
}

function PlatformCanvas() {
  const [showPayload, setShowPayload] = useState(false);
  return <ClientApp name="Vehicle care application">
    <div className="canvas-platform">
      <div className="canvas-phone"><small>My vehicle</small><strong>Ferrari 458 Italia</strong><hr />
        <small>Next service</small><strong>Engine air filter</strong><span>35,000 mi</span><small>Powered by SupercarDash</small>
      </div>
      <div className="canvas-api"><small>Authorized request · maintenance evaluation</small><strong>Embedded agent response</strong>
        <dl><dt>Vehicle</dt><dd>2014 Ferrari 458 Italia</dd><dt>Evidence</dt><dd>Recorded service at 30,400 mi</dd><dt>Output</dt><dd>Next service and supporting record</dd></dl>
        <button className="agent-action" type="button" aria-expanded={showPayload} onClick={() => setShowPayload(value => !value)}>Structured result</button>
        {showPayload && <pre aria-label="Illustrative structured result">{'{\n  "service": "Engine air filter",\n  "dueMileage": 35000,\n  "evidenceMileage": 30400\n}'}</pre>}
      </div>
    </div>
  </ClientApp>;
}

const canvases = [RetailCanvas, ShopCanvas, InventoryCanvas, PlatformCanvas];

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const audience = audiences[selected];
  const Canvas = canvases[selected];

  return <div className="enterprise-integration">
    <p>Embed automotive intelligence into your existing systems, customer experiences and business workflows.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {audiences.map(({ label, icon }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}><span aria-hidden="true">{icon}</span> {label}</button>)}
    </div>
    <div id="enterprise-integration-flow" className="enterprise-business-canvas" key={audience.label} role="group" aria-label={`${audience.label} integration example`}>
      <div className="canvas-system-strip" aria-label="Connected systems">{audience.systems.map(system => <span key={system}>{system}</span>)}</div>
      <div className="canvas-agent-link">
        <span>Authorized request</span><div><Image src="/images/developer-mark.webp" alt="" width={34} height={34} /><strong>SupercarDash Agent</strong></div><span>Structured result</span>
      </div>
      <Canvas />
    </div>
    <p className="commerce-note">Example integrations · Scoped permissions · Authorized data · Organization isolation</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
