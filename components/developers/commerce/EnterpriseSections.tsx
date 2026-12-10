"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { adaptiveDemoClients as workflows } from "@/components/developers/demo-navigation";
import { demoPadOffers, PadIllustration } from "./ProductReplay";
import ecosystem from "./EnterpriseEcosystem.module.css";

type IntegrationMode = "embedded" | "connected";
type PreviewProps = { mode: IntegrationMode; request: string };

function ClientPreview({ app, title, site, children, mode, request }: PreviewProps & {
  app: string; title: string; site: ReactNode; children: ReactNode;
}) {
  const connected = mode === "connected";
  const [open, setOpen] = useState(true);
  const panelId = useId();
  const panel = <section id={panelId} inert={!connected && !open} className="enterprise-preview" data-mode={mode} aria-label={connected ? app : "Embedded SupercarDash Agent"}>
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
    <div className="enterprise-client-site-body">
      <div className="enterprise-client-site-page">{site}</div>
      <div className="enterprise-client-site-dock">
        {panel}
        <button className="enterprise-client-site-launcher" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
          <span aria-hidden="true">{open ? "−" : "+"}</span> {open ? "Minimize agent" : "Open agent"}
        </button>
      </div>
    </div>
  </div>;
}

function RetailPreview(props: PreviewProps) {
  const offer = demoPadOffers[0];
  return <ClientPreview {...props} app="Retail storefront" title="Front brake pads for your 458" site={<>
    <p className="client-demo-path">Catalog / Brakes / Pads</p>
    <h3>Brake parts catalog</h3>
    <p className="client-demo-context">2014 Ferrari 458 Italia · Factory brakes</p>
    <div className="client-demo-catalog">
      {demoPadOffers.map((item, index) => <div key={item.reference}>
        <PadIllustration alternative={index === 1} />
        <strong>{item.classification}</strong>
        <span>${(item.price / 100).toFixed(2)} / pack</span>
      </div>)}
    </div>
  </>}>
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
  const [stage, setStage] = useState<"report" | "review" | "received">("report");

  return <ClientPreview {...props} app="Shop management" title="Report to service intake" site={<>
    <p className="client-demo-path">Service desk / Today</p>
    <h3>Shop intake queue</h3>
    <dl className="client-demo-records">
      <div><dt>458 Italia</dt><dd>{stage === "received" ? "Checked in" : "Awaiting arrival"}</dd></div>
      <div><dt>Work order</dt><dd>SCD-458-BR01</dd></div>
      <div><dt>Job</dt><dd>Front brakes</dd></div>
    </dl>
  </>}>
    <div className="enterprise-document-preview">
      <div><strong>Repair report SCD-458-BR01</strong><small>458 Italia · Technician-confirmed front brake job</small></div>
      {stage === "report" && <button className="enterprise-demo-action" type="button" onClick={() => setStage("review")}>Review report</button>}
    </div>
    {stage !== "report" && <div className="enterprise-shop-thread" aria-live="polite">
      <p className="enterprise-demo-user">Show me the repair report.</p>
      <p>Four pads and two rotors. Confirm hardware and consumables at intake.</p>
      {stage === "review" && <button className="enterprise-demo-action" type="button" onClick={() => setStage("received")}>Mark vehicle received</button>}
      {stage === "received" && <>
        <p className="enterprise-demo-user">The vehicle is here.</p>
        <div className="enterprise-preview-status"><strong>Vehicle received</strong><small>Intake logged with report SCD-458-BR01</small></div>
      </>}
    </div>}
    <small className="enterprise-preview-note">Illustrative work order · Separate technician sign-off completes the job</small>
  </ClientPreview>;
}

const fleet = [
  { id: "458", name: "Ferrari 458 Italia", readiness: 52, issue: "Front brake work pending" },
  { id: "f430", name: "Ferrari F430", readiness: 60, issue: "Cooling system inspection due" },
  { id: "488", name: "Ferrari 488 GTB", readiness: 74, issue: "Air filter service due" },
  { id: "nsx", name: "Acura NSX", readiness: 83, issue: "Inspection due soon" },
  { id: "720s", name: "McLaren 720S", readiness: 94, issue: "No open service items" },
  { id: "gt3", name: "Porsche 911 GT3", readiness: 98, issue: "No open service items" },
] as const;
const fleetTiers = [
  { id: "red", label: "Needs service", min: 0, max: 69 },
  { id: "orange", label: "Review soon", min: 70, max: 84 },
  { id: "green", label: "Ready", min: 85, max: 100 },
] as const;
type FleetTier = (typeof fleetTiers)[number]["id"];

function InventoryPreview(props: PreviewProps) {
  const [selectedTier, setSelectedTier] = useState<FleetTier>("red");
  const [drafts, setDrafts] = useState<readonly string[]>([]);
  const tier = fleetTiers.find(item => item.id === selectedTier)!;
  const vehicles = fleet.filter(item => item.readiness >= tier.min && item.readiness <= tier.max);
  const fleetHealth = Math.round(fleet.reduce((total, vehicle) => total + vehicle.readiness, 0) / fleet.length);

  return <ClientPreview {...props} app="Fleet operations" title="Fleet readiness" site={<>
    <p className="client-demo-path">Fleet / Inventory</p>
    <h3>Fleet inventory dashboard</h3>
    <p className="client-demo-context">{fleet.length} vehicles · {fleetHealth}/100 health score</p>
    <dl className="client-demo-records">
      {vehicles.map(vehicle => <div key={vehicle.id}><dt>{vehicle.name}</dt><dd>{drafts.includes(vehicle.id) ? "Service draft" : `${vehicle.readiness}/100`}</dd></div>)}
    </dl>
  </>}>
    <dl className="enterprise-fleet-summary">
      <div><dt>Total vehicles</dt><dd>{fleet.length}</dd></div>
      <div><dt>Fleet health score</dt><dd>{fleetHealth}<small> / 100</small></dd></div>
    </dl>
    <div className="enterprise-fleet-tiers" role="group" aria-label="Readiness tiers">
      {fleetTiers.map(item => <button key={item.id} type="button" data-tier={item.id}
        aria-pressed={selectedTier === item.id} onClick={() => setSelectedTier(item.id)}>
        <strong>{fleet.filter(vehicle => vehicle.readiness >= item.min && vehicle.readiness <= item.max).length}</strong>
        <span>{item.label}</span><small>{item.min}–{item.max}</small>
      </button>)}
    </div>
    <ul className="enterprise-fleet-vehicles" aria-label={`${tier.label} vehicles`}>
      {vehicles.map(vehicle => <li key={vehicle.id}>
        <div><strong>{vehicle.name}</strong><small>{vehicle.issue}</small></div>
        <span>{vehicle.readiness}<small> / 100</small></span>
        {tier.id !== "green" && (drafts.includes(vehicle.id)
          ? <small role="status">Service draft created</small>
          : <button className="enterprise-demo-action" aria-label={`Draft service for ${vehicle.name}`}
            type="button" onClick={() => setDrafts(current => [...new Set([...current, vehicle.id])])}>Draft service</button>)}
      </li>)}
    </ul>
    <small className="enterprise-preview-note">Illustrative scores and service drafts · No service request sent</small>
  </ClientPreview>;
}

const platformHandoff = [
  ["VIN", fitmentFixture.vehicle.vinLabel, "Vehicle registry"],
  ["Service", "Front brake intake recorded", "Service history"],
  ["Maintenance", "Air filter due at 35,000 mi", "Maintenance schedule"],
  ["Repair", "Front pads and rotors report", "Repair records"],
] as const;

function PlatformPreview(props: PreviewProps) {
  const [sent, setSent] = useState(false);

  return <ClientPreview {...props} app="Connected vehicle platform" title="Send vehicle intelligence" site={<>
    <p className="client-demo-path">Vehicle data / Integrations</p>
    <h3>Vehicle data console</h3>
    <p className="client-demo-context">{sent ? "4 records received" : "Awaiting SupercarDash handoff"}</p>
    <dl className="client-demo-records">
      {platformHandoff.map(([name, , destination]) => <div key={name}><dt>{destination}</dt><dd>{sent ? "Synced" : "Ready"}</dd></div>)}
    </dl>
  </>}>
    <dl className="enterprise-platform-handoff">
      {platformHandoff.map(([name, value, destination]) => <div key={name}>
        <dt>{name}</dt><dd>{value}<small>→ {destination}</small></dd>
      </div>)}
    </dl>
    {sent
      ? <div className="enterprise-preview-status" role="status"><strong>Received by client systems</strong><small>4 sample records</small></div>
      : <button className="enterprise-demo-action" type="button" onClick={() => setSent(true)}>Send to client systems</button>}
    <small className="enterprise-preview-note">Powered by SupercarDash · Simulated handoff</small>
  </ClientPreview>;
}

const previews = [RetailPreview, ServicePreview, InventoryPreview, PlatformPreview];

const environments = {
  retailer: {
    systems: "Parts catalog · Vehicle configuration · Storefront",
    outcome: "Move from verified fitment to a draft cart.",
    position: "50% 45%",
  },
  service: {
    systems: "Work order · Inspection report · Service desk",
    outcome: "Review the repair report and check in the vehicle.",
    position: "47% 45%",
  },
  inventory: {
    systems: "Fleet records · Readiness dashboard · Service scheduling",
    outcome: "Prioritize vehicles for service and prepare a draft.",
    position: "50% 46%",
  },
  platform: {
    systems: "Vehicle registry · Maintenance schedule · Service and repair records",
    outcome: "Send VIN, maintenance, service, and repair records to your platform.",
    position: "49% 42%",
  },
} as const;

export function EnterpriseSolutions({ mode }: { mode: IntegrationMode }) {
  const [selected, setSelected] = useState(0);
  useEffect(() => {
    function synchronizeClient() {
      const index = workflows.findIndex(item => item.id === window.location.hash.slice(1));
      setSelected(Math.max(0, index));
    }
    synchronizeClient();
    window.addEventListener("hashchange", synchronizeClient);
    return () => window.removeEventListener("hashchange", synchronizeClient);
  }, []);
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
  const environment = environments[workflow.id];

  function selectClient(index: number) {
    if (index === selected) return;
    window.history.pushState(null, "", `#${workflows[index].id}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  return <>
    <DeveloperPageHeading eyebrow="Developer platform" title="Adaptive Automotive Intelligence" titleId="adaptive-intelligence-heading"
      description="Embed the SupercarDash agent in your app or connect it to your own agent for fitment, maintenance, and repair decisions." />
    <section className={ecosystem.map} aria-label="Connected automotive environments">
      <div className={ecosystem.scenes} role="group" aria-label="Choose an industry workflow">
        {workflows.map((item, index) => <button key={item.id} type="button" className={ecosystem.environment}
          aria-pressed={index === selected} aria-controls="enterprise-integration-flow" onClick={() => selectClient(index)}>
          <span className={ecosystem.image} aria-hidden="true" style={{
            backgroundImage: `url(/images/enterprise-workflows/${item.id}.webp)`,
            backgroundPosition: environments[item.id].position,
          }} />
          <span className={ecosystem.label}>{item.label}</span>
          <span className={ecosystem.terminal} aria-hidden="true" />
        </button>)}
      </div>
      <div className={ecosystem.connection} aria-hidden="true">
        <div className={ecosystem.routes}>
          {workflows.map((item, index) => <span key={item.id} data-active={index === selected} />)}
        </div>
        <span className={ecosystem.hub}>SupercarDash Intelligence</span>
      </div>
      <div className={ecosystem.outcome} aria-live="polite" aria-atomic="true">
        <div><p>{workflow.label}</p><h2>{environment.outcome}</h2></div>
        <span>{environment.systems}</span>
      </div>
    </section>
    <div className="enterprise-integration enterprise-art">
      <div id="enterprise-integration-flow" className="enterprise-scene embedded-enterprise-scene" ref={scene} data-in-view={inView} data-scene={workflow.id} key={`${workflow.id}-${mode}`}
        role="group" aria-label={`${workflow.label} integration example`}>
        <div className="enterprise-scene-result"><Preview mode={mode} request={workflow.request} /></div>
      </div>
    </div>
  </>;
}
