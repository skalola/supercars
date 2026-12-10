"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { demoPadOffers, PadIllustration } from "./ProductReplay";

const workflows = [
  { id: "retailer", operation: "Resolve fitment", request: "Which front pads fit this 458?", label: "Parts retailers", systems: ["Vehicle record", "Catalog / PIM", "Fitment database", "Inventory & pricing"] },
  { id: "service", operation: "Prepare repair work order", request: "Prepare the front brake job from this inspection.", label: "Service shops", systems: ["Technician inspection", "Parts catalog", "Work orders & scheduling", "Service records"] },
  { id: "inventory", operation: "Assess inspection evidence", request: "What needs review before this 458 is listed?", label: "Dealers & manufacturers", systems: ["VIN & OEM specs", "Dealer inventory", "Maintenance & repairs", "Inspection & reconditioning"] },
  { id: "platform", operation: "Evaluate next service", request: "What’s the next service for this vehicle?", label: "Automotive platforms", systems: ["Vehicle database", "Business APIs", "Parts catalog", "Service & commerce"] },
] as const;

type IntegrationMode = "embedded" | "connected";
type PreviewProps = { mode: IntegrationMode; request: string };

function ClientPreview({ app, title, children, mode, request }: PreviewProps & { app: string; title: string; children: ReactNode }) {
  const connected = mode === "connected";
  const [open, setOpen] = useState(true);
  const panelId = useId();
  const panel = <section id={panelId} hidden={!connected && !open} className="enterprise-preview" data-mode={mode} aria-label={connected ? app : "Embedded SupercarDash Agent"}>
    <div className="enterprise-preview-bar">
      <i aria-hidden="true" />
      <strong>{connected ? app : "SupercarDash Agent"}</strong>
      <small>{connected ? "Client’s agent" : "Standalone agent"}</small>
    </div>
    <div className="enterprise-preview-content">
      <p className="enterprise-client-request">{request}</p>
      <span className="enterprise-arrival" aria-hidden="true">Receiving agent result…</span>
      <div className="enterprise-in-app-result">
        {connected && <small className="enterprise-result-source">Structured result from SupercarDash</small>}
        <h3>{title}</h3>{children}
      </div>
    </div>
  </section>;

  if (connected) return panel;
  return <div className="enterprise-client-site">
    <div className="enterprise-client-site-bar"><strong>{app}</strong><small>Client application</small></div>
    <div className="enterprise-client-site-page">
      <strong>458 Italia</strong>
      <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Sample Ferrari 458 Italia" width={420} height={260}
        sizes="(max-width: 760px) 80vw, 340px" />
    </div>
    <div className="enterprise-client-site-dock">
      {panel}
      <button className="enterprise-client-site-launcher" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
        <span aria-hidden="true">{open ? "−" : "+"}</span> {open ? "Minimize agent" : "Open agent"}
      </button>
    </div>
  </div>;
}

function RetailPreview(props: PreviewProps) {
  const offer = demoPadOffers[0];
  return <ClientPreview {...props} app="Retail storefront" title="Front brake pads for your 458">
    <p className="enterprise-preview-note">VIN resolved · Factory carbon-ceramic configuration</p>
    <div className="enterprise-catalog-preview">{demoPadOffers.map((item, index) => <div key={item.reference}>
      <PadIllustration alternative={index === 1} />
      <strong>{item.classification}</strong><small>{item.reference}</small>
      <span>${(item.price / 100).toFixed(2)} / pack</span>
    </div>)}</div>
    {offer && <div className="enterprise-preview-status enterprise-animation-result">
      <span><strong>Draft cart</strong><small>{offer.reference} · {offer.packages} packs</small></span>
      <strong>${(offer.total / 100).toFixed(2)}</strong>
    </div>}
    <small className="enterprise-preview-note">Catalog fitment supported · Illustrative offers</small>
  </ClientPreview>;
}

function ServicePreview(props: PreviewProps) {
  return <ClientPreview {...props} app="Shop management" title="Front brake work order">
    <div className="enterprise-document-preview"><span aria-hidden="true">▤</span>
      <div><strong>Repair report SCD-458-BR01</strong><small>Technician finding · Pads and rotors</small></div>
    </div>
    <dl className="enterprise-preview-facts"><dt>Pads</dt><dd>4</dd><dt>Rotors</dt><dd>2</dd><dt>Other</dt><dd>Cleaner · confirm hardware</dd></dl>
    <div className="enterprise-preview-status"><span>Appointment draft</span><small>Awaiting shop approval</small></div>
    <div className="enterprise-completion enterprise-animation-result"><span aria-hidden="true">↳</span>
      <div><strong>Separate technician sign-off</strong><small>Completion updates the service log and installed parts.</small></div>
    </div>
  </ClientPreview>;
}

function InventoryPreview(props: PreviewProps) {
  return <ClientPreview {...props} app="Used vehicle inventory" title="458 Italia · CPO assessment">
    <div className="enterprise-inventory-cover">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" width={420} height={130} alt="Ferrari 458 Italia" sizes="(max-width: 760px) 80vw, 400px" />
      <span>2014 · 34,900 mi</span>
    </div>
    <small className="enterprise-preview-note">{fitmentFixture.vehicle.vinLabel} · 4.5L V8</small>
    <dl className="enterprise-assessment enterprise-animation-result">
      <dt data-condition="recorded">Recorded</dt><dd>Factory brakes · filter replaced at 30,400 mi</dd>
      <dt data-condition="due">Recondition</dt><dd>Air filter due · reconcile brake inspection</dd>
      <dt data-condition="gap">Evidence gap</dt><dd>Modification history incomplete</dd>
    </dl>
    <small className="enterprise-preview-note">Certification requires manufacturer approval.</small>
  </ClientPreview>;
}

function PlatformPreview(props: PreviewProps) {
  return <ClientPreview {...props} app="Vehicle care app" title="Your next service">
    <div className="enterprise-device-preview enterprise-animation-result">
      <small>My garage</small><strong>Ferrari 458 Italia</strong>
      <div><small>Next at 35,000 mi</small><strong>Engine air filter</strong></div>
      <small>Powered by SupercarDash</small>
    </div>
    <div className="enterprise-preview-status"><span>Maintenance result</span><small>Filter replaced at 30,400 mi</small></div>
  </ClientPreview>;
}

const previews = [RetailPreview, ServicePreview, InventoryPreview, PlatformPreview];

function SignalPaths({ service }: { service: boolean }) {
  return <svg className="enterprise-signal-paths" viewBox="0 0 1000 510" preserveAspectRatio="none" aria-hidden="true">
    <path pathLength={1} d="M227 106H246Q263 106 263 127V252" />
    <path pathLength={1} d="M227 154H248Q263 154 263 177V252" />
    <path pathLength={1} d="M227 202H250Q263 202 263 222V252" />
    <path pathLength={1} d="M227 250H263V296H296" />
    <path pathLength={1} className="enterprise-path-output" d="M332 296H350Q365 296 365 274V255H386" />
    {service && <path className="enterprise-path-feedback" d="M410 429H240Q216 429 216 398V373H155" />}
  </svg>;
}

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const [mode, setMode] = useState<IntegrationMode>("embedded");
  const scene = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const node = scene.current;
    if (!node || inView) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setInView(true);
      observer.disconnect();
    }, { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, selected, mode]);
  const workflow = workflows[selected];
  const Preview = previews[selected];
  const integrationPicker = <div role="group" aria-label="Integration path" className="enterprise-mode-picker">
      <button type="button" aria-pressed={mode === "embedded"} aria-controls="enterprise-integration-flow" onClick={() => setMode("embedded")}>Embedded in your app</button>
      <button type="button" aria-pressed={mode === "connected"} aria-controls="enterprise-integration-flow" onClick={() => setMode("connected")}>Connected to your agent</button>
    </div>;

  return <div className="enterprise-integration enterprise-art">
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {workflows.map(({ label }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => setSelected(index)}>{label}</button>)}
    </div>
    <label className="enterprise-mobile-chooser">
      <span>Explore a workflow</span>
      <select value={selected} aria-controls="enterprise-integration-flow" onChange={event => setSelected(Number(event.target.value))}>
        {workflows.map(({ label, id }, index) => <option key={id} value={index}>{label}</option>)}
      </select>
    </label>
    <div className="enterprise-desktop-mode">{integrationPicker}</div>
    <div id="enterprise-integration-flow" className="enterprise-scene embedded-enterprise-scene" ref={scene} data-in-view={inView} data-scene={workflow.id} key={`${workflow.id}-${mode}`}
      role="group" aria-label={`${workflow.label} integration example`}>
      <Image className="enterprise-scene-image" src={`/images/enterprise-workflows/${workflow.id}.webp`}
        fill sizes="(max-width: 760px) 100vw, 1200px" alt="" />
      <SignalPaths service={workflow.id === "service"} />
      <div className="enterprise-scene-systems">
        <small>{mode === "connected" ? "Context from your agent" : "From your systems"}</small>
        <ul>{workflow.systems.map(name => <li key={name}><span aria-hidden="true" />{name}</li>)}</ul>
      </div>
      <div className="enterprise-scene-agent">
        <Image src="/images/developer-mark.webp" width={42} height={42} alt="" />
        <strong>SupercarDash Agent</strong>
        <small>{workflow.operation}</small>
        <small>Authenticated API · Example integration</small>
      </div>
      <div className="enterprise-scene-result"><Preview mode={mode} request={workflow.request} /></div>
      {workflow.id === "service" && <div className="enterprise-scene-feedback enterprise-animation-result">↶ Authorized completion → Vehicle record</div>}
    </div>
    <details className="enterprise-mobile-details">
      <summary>How this result was produced</summary>
      <div className="enterprise-mobile-trace">
        <p><strong>Request</strong><br />{workflow.request}</p>
        <p><strong>{mode === "connected" ? "Context from your agent" : "From your systems"}</strong><br />{workflow.systems.join(" · ")}</p>
        <p><strong>SupercarDash Agent</strong><br />{workflow.operation}<br /><small>Authenticated API · Example integration</small></p>
        {workflow.id === "service" && <p>Authorized completion can update the vehicle record.</p>}
        {integrationPicker}
      </div>
    </details>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
