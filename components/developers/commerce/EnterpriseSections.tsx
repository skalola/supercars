"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { adaptiveDemoClients as workflows } from "@/components/developers/demo-navigation";
import { demoPadOffers, PadIllustration } from "./ProductReplay";
import styles from "./EnterpriseClientDemo.module.css";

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
    <div className={`enterprise-preview-content ${styles.thread}`} role="region" aria-label="Demo conversation" tabIndex={0}>
      <p className="enterprise-demo-user">{request}</p>
      <div className="enterprise-in-app-result">
        {connected && <small className="enterprise-result-source">Structured result from SupercarDash</small>}
        <h3>{title}</h3>{children}
      </div>
    </div>
  </section>;

  return <div className="enterprise-client-site">
    <div className="enterprise-client-site-bar"><strong>{app}</strong><small>Client application</small></div>
    <div className={`enterprise-client-site-body ${styles.siteBody}`}>
      <div className="enterprise-client-site-page">{site}</div>
      <div className="enterprise-client-site-dock">
        {panel}
        {!connected && <button className="enterprise-client-site-launcher" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
          <span aria-hidden="true">{open ? "−" : "+"}</span> {open ? "Minimize agent" : "Open agent"}
        </button>}
      </div>
    </div>
  </div>;
}

function ChatFollowup({ children }: { children: ReactNode }) {
  const turn = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const thread = turn.current?.closest<HTMLElement>(`.${styles.thread}`);
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, []);
  return <div className="enterprise-shop-thread" ref={turn} aria-live="polite">{children}</div>;
}

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount / 100);
}

function RetailPreview(props: PreviewProps) {
  const [selected, setSelected] = useState(0);
  const [cart, setCart] = useState<(typeof demoPadOffers)[number] | null>(null);
  const offer = demoPadOffers[selected];

  return <ClientPreview {...props} app="Retail storefront" title="Front brake pads for your 458" site={<>
    <div className={styles.siteNav}><strong>Apex Parts</strong><span>Brakes</span><span>Draft cart · {cart?.packages ?? 0}</span></div>
    <p className="client-demo-path">Parts / Brakes / Front pads</p>
    <h3>Brake parts catalog</h3>
    <div className={styles.storeVehicle}><strong>Your vehicle</strong><span>2014 Ferrari 458 Italia · Factory carbon-ceramic brakes</span></div>
    <div className={styles.storeProducts}>
      {demoPadOffers.map((item, index) => <article key={item.reference}>
        <div className={styles.productImage}><PadIllustration alternative={index === 1} /></div>
        <div className={styles.productDetails}>
          <strong>{item.classification} front pads</strong>
          <span>{item.brand && `${item.brand} · `}{item.unitsPerPackage} per pack</span>
          <b>{money(item.price, item.currency)}</b>
          <button type="button" aria-pressed={index === selected} aria-label={`View ${item.classification.toLowerCase()} in agent`}
            onClick={() => setSelected(index)}>{index === selected ? "Selected in agent" : "View in agent"}</button>
        </div>
      </article>)}
    </div>
    {cart && <p className={styles.siteStatus}><strong>{cart.packages} packs in draft cart</strong> · {money(cart.total, cart.currency)}</p>}
  </>}>
    <p>I matched the VIN to the factory carbon-ceramic brakes. Both options fit that front axle in the sample catalog.</p>
    <div className="enterprise-catalog-preview" role="group" aria-label="Compatible front pads">
      {demoPadOffers.map((item, index) => <button key={item.reference} type="button" aria-pressed={index === selected}
        className={styles.chatOption} onClick={() => setSelected(index)}>
        <PadIllustration alternative={index === 1} />
        <strong>{item.classification}</strong><small>{money(item.total, item.currency)} · {item.packages} packs</small>
      </button>)}
    </div>
    {offer && cart !== offer && <button className="enterprise-demo-action" type="button" onClick={() => setCart(offer)}>{cart ? "Update draft cart" : "Add to draft cart"}</button>}
    {cart && <ChatFollowup key={cart.reference}>
      <p className="enterprise-demo-user">Add those pads to my cart.</p>
      <p>I added {cart.packages} packs to the storefront’s draft cart. You can review it before checkout.</p>
      <div className="enterprise-preview-status"><strong>Draft cart</strong><span>{money(cart.total, cart.currency)}</span></div>
    </ChatFollowup>}
    <small className="enterprise-preview-note">Illustrative fitment, offers and pricing.</small>
  </ClientPreview>;
}

const shopSchedule = [
  { time: "9:00 AM", appointments: ["488 GTB · Inspection", "F430 · Cooling check"] },
  { time: "10:30 AM", appointments: ["458 Italia · Front brakes", "Available"] },
  { time: "1:00 PM", appointments: ["Available", "911 GT3 · Oil service"] },
] as const;

function ServicePreview(props: PreviewProps) {
  const [stage, setStage] = useState<"report" | "review" | "received">("report");

  return <ClientPreview {...props} app="Shop management" title="Report to service intake" site={<>
    <div className={styles.siteNav}><strong>Trackside Service</strong><span>Schedule</span><span>2 service bays</span></div>
    <p className="client-demo-path">Service desk / Appointments</p>
    <h3>Appointment calendar</h3>
    <p className="client-demo-context">Friday, January 8 · Sample schedule</p>
    <div className={styles.tableWrap}><table className={styles.calendar}>
      <caption className="sr-only">Service appointment schedule by bay</caption>
      <thead><tr><th scope="col">Time</th><th scope="col">Bay 1</th><th scope="col">Bay 2</th></tr></thead>
      <tbody>{shopSchedule.map(({ time, appointments }) => <tr key={time}>
        <th scope="row">{time}</th>
        {appointments.map(appointment => <td key={appointment} data-booked={appointment !== "Available"} data-featured={appointment.startsWith("458")}>
          {appointment}
          {appointment.startsWith("458") && <small>{stage === "received" ? "Checked in" : "Awaiting arrival"}</small>}
        </td>)}
      </tr>)}</tbody>
    </table></div>
  </>}>
    <p>I found the 10:30 appointment in Bay 1 and its technician-confirmed brake report.</p>
    <div className="enterprise-document-preview">
      <div><strong>Repair report SCD-458-BR01</strong><small>458 Italia · Technician-confirmed front brake job</small></div>
      {stage === "report" && <button className="enterprise-demo-action" type="button" onClick={() => setStage("review")}>Review report</button>}
    </div>
    {stage !== "report" && <div className="enterprise-shop-thread" aria-live="polite">
      <p className="enterprise-demo-user">Show me the repair report.</p>
      <p>Four pads and two rotors. Confirm hardware and consumables at intake.</p>
      {stage === "review" && <button className="enterprise-demo-action" type="button" onClick={() => setStage("received")}>Mark vehicle received</button>}
      {stage === "received" && <ChatFollowup>
        <p className="enterprise-demo-user">The vehicle is here.</p>
        <p>I checked the 458 into Bay 1 and linked its repair report to the appointment.</p>
        <div className="enterprise-preview-status"><strong>Vehicle received</strong><small>Intake logged with report SCD-458-BR01</small></div>
      </ChatFollowup>}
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
    <div className={styles.siteNav}><strong>Fleet Operations</strong><span>Inventory</span><span>Service planning</span></div>
    <p className="client-demo-path">Inventory / Service readiness</p>
    <h3>Fleet inventory dashboard</h3>
    <dl className={styles.fleetSummary}>
      <div><dt>Total vehicles</dt><dd>{fleet.length}</dd></div>
      <div><dt>Fleet health score</dt><dd>{fleetHealth}<small> / 100</small></dd></div>
    </dl>
    <div className={styles.fleetTiers} role="group" aria-label="Readiness tiers">
      {fleetTiers.map(item => <button key={item.id} type="button" data-tier={item.id}
        aria-pressed={selectedTier === item.id} onClick={() => setSelectedTier(item.id)}>
        <strong>{fleet.filter(vehicle => vehicle.readiness >= item.min && vehicle.readiness <= item.max).length}</strong>
        <span>{item.label}</span><small>{item.min}–{item.max}</small>
      </button>)}
    </div>
    <div className={styles.tableWrap}><table className={styles.fleetTable}>
      <caption className="sr-only">{tier.label} fleet inventory</caption>
      <thead><tr><th scope="col">Vehicle</th><th scope="col">Readiness</th><th scope="col">Service status</th></tr></thead>
      <tbody>{vehicles.map(vehicle => <tr key={vehicle.id}>
        <th scope="row">{vehicle.name}</th><td>{vehicle.readiness}/100</td>
        <td>{drafts.includes(vehicle.id) ? "Service draft" : vehicle.issue}</td>
      </tr>)}</tbody>
    </table></div>
  </>}>
    <p>The sample fleet has {fleet.length} vehicles and averages {fleetHealth}/100. Open a readiness tier in the dashboard to review the vehicles and their next service steps.</p>
    <ul className="enterprise-fleet-vehicles" aria-label={`${tier.label} vehicles`}>
      {vehicles.map(vehicle => <li key={vehicle.id}>
        <div><strong>{vehicle.name}</strong><small>{vehicle.issue}</small></div>
        <span>{vehicle.readiness}<small> / 100</small></span>
        {tier.id !== "green" && (drafts.includes(vehicle.id)
          ? <small role="status">Service draft created</small>
          : <button className="enterprise-demo-action" aria-label={`Draft service for ${vehicle.name}`}
            type="button" onClick={() => setDrafts(current => [...current, vehicle.id])}>Draft service</button>)}
      </li>)}
    </ul>
    {vehicles.filter(vehicle => drafts.includes(vehicle.id)).map(vehicle => <ChatFollowup key={vehicle.id}>
      <p className="enterprise-demo-user">Draft service for the {vehicle.name}.</p>
      <p>I added a draft to the fleet dashboard for your service team to review.</p>
    </ChatFollowup>)}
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
    <div className={styles.siteNav}><strong>Vehicle Data Hub</strong><span>Integrations</span><span>Sample environment</span></div>
    <p className="client-demo-path">Vehicle data / Integrations</p>
    <h3>Vehicle data console</h3>
    <p className="client-demo-context">{sent ? "4 records received" : "Awaiting SupercarDash handoff"}</p>
    <dl className="client-demo-records">
      {platformHandoff.map(([name, , destination]) => <div key={name}><dt>{destination}</dt><dd>{sent ? "Synced" : "Ready"}</dd></div>)}
    </dl>
  </>}>
    <p>I found four records for this vehicle. Review the VIN, service, maintenance and repair records before sending them to your platform.</p>
    <dl className="enterprise-platform-handoff">
      {platformHandoff.map(([name, value, destination]) => <div key={name}>
        <dt>{name}</dt><dd>{value}<small>→ {destination}</small></dd>
      </div>)}
    </dl>
    {sent
      ? <ChatFollowup>
          <p className="enterprise-demo-user">Send all four records.</p>
          <div className="enterprise-preview-status" role="status"><strong>Received by client systems</strong><small>4 sample records</small></div>
        </ChatFollowup>
      : <button className="enterprise-demo-action" type="button" onClick={() => setSent(true)}>Send to client systems</button>}
    <small className="enterprise-preview-note">Powered by SupercarDash · Simulated handoff</small>
  </ClientPreview>;
}

const previews = [RetailPreview, ServicePreview, InventoryPreview, PlatformPreview];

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
  const workflow = workflows[selected];
  const Preview = previews[selected];

  function selectClient(index: number) {
    if (index === selected) return;
    window.history.pushState(null, "", `#${workflows[index].id}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  return <>
    <DeveloperPageHeading eyebrow="Developer platform" title="Adaptive Automotive Intelligence" titleId="adaptive-intelligence-heading"
      description="Embed the SupercarDash agent in your app or connect it to your own agent for fitment, maintenance, and repair decisions." />
    <label className={styles.clientSelector}>
      <span>Client example</span>
      <select value={selected} aria-controls="enterprise-integration-flow" onChange={event => selectClient(Number(event.target.value))}>
        {workflows.map((item, index) => <option value={index} key={item.id}>{item.label}</option>)}
      </select>
    </label>
    <div className="enterprise-integration enterprise-art">
      <div id="enterprise-integration-flow" className="enterprise-scene embedded-enterprise-scene" data-scene={workflow.id} key={`${workflow.id}-${mode}`}
        role="group" aria-label={`${workflow.label} integration example`}>
        <div className="enterprise-scene-result"><Preview mode={mode} request={workflow.request} /></div>
      </div>
    </div>
  </>;
}
