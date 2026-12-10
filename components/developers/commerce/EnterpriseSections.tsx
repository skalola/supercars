"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { demoPadOffers, PadIllustration } from "./ProductReplay";

const workflows = [
  { id: "retailer", operation: "Resolve fitment", steps: [["Identify vehicle", "Recorded carbon-ceramic brakes narrow the catalog search."], ["Check fitment", "The catalog supports both displayed pad options for that configuration."], ["Draft cart", "Two packs return to the retailer’s cart for $390 in this example."]], label: "Parts retailers", systems: ["Vehicle record", "Catalog / PIM", "Fitment database", "Inventory & pricing"], value: "Resolve fitment uncertainty and streamline parts discovery within your storefront." },
  { id: "service", operation: "Prepare repair work order", steps: [["Read inspection", "The technician identified front pads and rotors for replacement."], ["Prepare work order", "The shop receives a repair report and quantities for the job."], ["Update service log", "A separate technician sign-off records completed work."]], label: "Service shops", systems: ["Technician inspection", "Parts catalog", "Work orders & scheduling", "Service records"], value: "Connect repair preparation, service fulfillment and vehicle history." },
  { id: "inventory", operation: "Assess inspection evidence", steps: [["Resolve inventory VIN", "Factory specifications and the available maintenance records establish the baseline."], ["Review condition", "Service history puts the filter on the upcoming service list and flags the brake record for review."], ["Flag evidence gap", "Incomplete modification history stays unresolved for the manufacturer’s review."]], label: "Dealers & manufacturers", systems: ["VIN & OEM specs", "Dealer inventory", "Maintenance & repairs", "Inspection & reconditioning"], value: "Support inventory assessment, vehicle transparency and buyer confidence." },
  { id: "platform", operation: "Evaluate next service", steps: [["Read vehicle context", "The client app sends the vehicle and its recorded filter service."], ["Evaluate interval", "The demo maintenance interval puts the next filter service at 35,000 mi."], ["Return in app", "The vehicle care app displays the recommendation and supporting record."]], label: "Automotive platforms", systems: ["Vehicle database", "Business APIs", "Parts catalog", "Service & commerce"], value: "Embed specialized automotive intelligence into your existing product." },
] as const;

function ClientPreview({ app, title, children }: { app: string; title: string; children: ReactNode }) {
  return <div className="enterprise-preview">
    <div className="enterprise-preview-bar"><span aria-hidden="true">● ● ●</span><strong>{app}</strong><small>Client application</small></div>
    <div className="enterprise-preview-content"><h3>{title}</h3>{children}</div>
  </div>;
}

function RetailPreview() {
  const offer = demoPadOffers[0];
  return <ClientPreview app="Retail storefront" title="Front brake pads for your 458">
    <p className="enterprise-preview-note" data-story-beat="0">VIN resolved · Factory carbon-ceramic configuration</p>
    <div className="enterprise-catalog-preview" data-story-beat="1">{demoPadOffers.map((item, index) => <div key={item.reference}>
      <PadIllustration alternative={index === 1} />
      <strong>{item.classification}</strong><small>{item.reference}</small>
      <span>${(item.price / 100).toFixed(2)} / pack</span>
    </div>)}</div>
    {offer && <div className="enterprise-preview-status enterprise-animation-result" data-story-beat="2">
      <span><strong>Draft cart</strong><small>{offer.reference} · {offer.packages} packs</small></span>
      <strong>${(offer.total / 100).toFixed(2)}</strong>
    </div>}
    <small className="enterprise-preview-note">Catalog fitment supported · Illustrative offers</small>
  </ClientPreview>;
}

function ServicePreview() {
  return <ClientPreview app="Shop management" title="Front brake work order">
    <div className="enterprise-document-preview" data-story-beat="0"><span aria-hidden="true">▤</span>
      <div><strong>Repair report SCD-458-BR01</strong><small>Technician finding · Pads and rotors</small></div>
    </div>
    <dl className="enterprise-preview-facts" data-story-beat="1"><dt>Pads</dt><dd>4</dd><dt>Rotors</dt><dd>2</dd><dt>Other</dt><dd>Cleaner · confirm hardware</dd></dl>
    <div className="enterprise-preview-status"><span>Appointment draft</span><small>Awaiting shop approval</small></div>
    <div className="enterprise-completion enterprise-animation-result" data-story-beat="2"><span aria-hidden="true">↳</span>
      <div><strong>Separate technician sign-off</strong><small>Completion updates the service log and installed parts.</small></div>
    </div>
  </ClientPreview>;
}

function InventoryPreview() {
  return <ClientPreview app="Used vehicle inventory" title="458 Italia · CPO assessment">
    <div className="enterprise-inventory-cover" data-story-beat="0">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" width={420} height={130} alt="Ferrari 458 Italia" sizes="(max-width: 760px) 80vw, 400px" />
      <span>2014 · 34,900 mi</span>
    </div>
    <small className="enterprise-preview-note">{fitmentFixture.vehicle.vinLabel} · 4.5L V8</small>
    <dl className="enterprise-assessment enterprise-animation-result">
      <dt data-condition="recorded">Recorded</dt><dd>Factory brakes · filter replaced at 30,400 mi</dd>
      <dt data-condition="due">Recondition</dt><dd data-story-beat="1">Air filter due · reconcile brake inspection</dd>
      <dt data-condition="gap">Evidence gap</dt><dd data-story-beat="2">Modification history incomplete</dd>
    </dl>
    <small className="enterprise-preview-note">Certification requires manufacturer approval.</small>
  </ClientPreview>;
}

function PlatformPreview() {
  return <ClientPreview app="Vehicle care app" title="Your next service">
    <div className="enterprise-device-preview enterprise-animation-result">
      <small>My garage</small><strong data-story-beat="0">Ferrari 458 Italia</strong>
      <div data-story-beat="2"><small>Next at 35,000 mi</small><strong>Engine air filter</strong></div>
      <small>Powered by SupercarDash</small>
    </div>
    <div className="enterprise-preview-status" data-story-beat="1"><span>Maintenance result</span><small>Filter replaced at 30,400 mi</small></div>
  </ClientPreview>;
}

const previews = [RetailPreview, ServicePreview, InventoryPreview, PlatformPreview];

function SignalPaths({ service }: { service: boolean }) {
  return <svg className="enterprise-signal-paths" viewBox="0 0 1000 510" preserveAspectRatio="none" aria-hidden="true">
    <path pathLength={1} d="M220 104H242Q275 104 292 151L341 240" />
    <path pathLength={1} d="M220 152H259Q280 152 294 192L341 240" />
    <path pathLength={1} d="M220 200H274Q302 200 341 240" />
    <path pathLength={1} d="M220 248H264Q295 248 341 240" />
    <path pathLength={1} className="enterprise-path-output" d="M411 251H530Q555 251 555 274V291H645" />
    {service && <path className="enterprise-path-feedback" d="M677 413H323Q280 413 280 371V347Q280 314 244 314H151" />}
  </svg>;
}

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const [step, setStep] = useState(2);
  const workflow = workflows[selected];
  const Preview = previews[selected];

  return <div className="enterprise-integration enterprise-art">
    <p>Automotive intelligence embedded into your existing systems and customer experiences.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {workflows.map(({ label }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => { setSelected(index); setStep(2); }}>{label}</button>)}
    </div>
    <div id="enterprise-integration-flow" className="enterprise-scene" data-scene={workflow.id} data-step={step} key={workflow.id}
      role="group" aria-label={`${workflow.label} integration example`}>
      <Image className="enterprise-scene-image" src={`/images/enterprise-workflows/${workflow.id}.webp`}
        fill sizes="(max-width: 760px) 100vw, 1200px" alt="" />
      <SignalPaths key={step} service={workflow.id === "service"} />
      <div className="enterprise-scene-systems">
        <small>Connected systems</small>
        <ul>{workflow.systems.map(name => <li key={name}><span aria-hidden="true" />{name}</li>)}</ul>
      </div>
      <div className="enterprise-scene-agent">
        <Image src="/images/developer-mark.webp" width={42} height={42} alt="" />
        <strong>SupercarDash Agent</strong>
        <small>{workflow.operation}</small>
        <small>Authenticated API</small>
      </div>
      <div className="enterprise-scene-result"><Preview /></div>
      {workflow.id === "service" && <div className="enterprise-scene-feedback enterprise-animation-result">↶ Authorized completion → Vehicle record</div>}
    </div>
    <div className="enterprise-story-steps" role="group" aria-label="Workflow stages">
      {workflow.steps.map(([label], index) => <button key={label} type="button" aria-pressed={step === index} aria-controls="enterprise-step-detail"
        onClick={() => setStep(index)}>{label}</button>)}
    </div>
    <p id="enterprise-step-detail" className="enterprise-step-detail" aria-live="polite">{workflow.steps[step][1]}</p>
    <p className="commerce-note"><strong>{workflow.value}</strong> Illustrative integration.</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
