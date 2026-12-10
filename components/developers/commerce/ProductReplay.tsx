"use client";

import Image from "next/image";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BuildSheetPanel } from "@/components/vehicle-workspace/BuildSheetPanel";
import { MaintenancePanel } from "@/components/vehicle-workspace/MaintenancePanel";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ServiceRecordsPanel } from "@/components/vehicle-workspace/ServiceRecordsPanel";
import { CategoryLineIcon } from "@/components/parts/storefront/CategoryLineIcon";
import { getMaintenanceHealth, getMaintenanceSummary } from "@/modules/maintenance/domain/maintenance-health";
import { projectServiceRecordRows, type ServiceRecordSource } from "@/modules/service-intelligence/presentation/service-records";
import { buildPilotCase, miles, pilotRequirementLabel, pilotVehicles } from "./pilot-workflow";
import { AgentProductScene } from "./AgentConversation";
import { ConfigurationExplorer } from "./VehicleDiagrams";

const car = pilotVehicles[0];
const maintenanceRule = { serviceName: "Engine air filter service", intervalMiles: 5000, intervalMonths: null };
const sampleHistory: ServiceRecordSource[] = [
  { id: "inspection", serviceDate: "2026-12-05T12:00:00Z", mileage: car.mileage, shopName: "Service team", description: "Front axle inspection · pad and rotor replacement confirmed", cost: null },
  { id: "filter", serviceDate: "2026-07-10T12:00:00Z", mileage: car.lastService, shopName: "Service team", description: "[Engine air filter service] Filter replaced", cost: null },
];
const completion: ServiceRecordSource = { id: "sign-off", serviceDate: "2026-12-06T12:00:00Z", mileage: car.mileage, shopName: "Service team", description: "Front pads and rotors replaced · technician sign-off reviewed", cost: null };
const sampleSolution = buildPilotCase(car, "repair", true).solution;
const sampleTotal = sampleSolution.basket?.total;
const currency = sampleTotal?.currency ?? "USD";
const formatMoney = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);

const demoSupplier = "SupercarDash demonstration catalog";
const demoShop = "Example Brake Workshop";
const padLines = sampleSolution.basket?.lines.filter(line => line.component === "front brake pads") ?? [];
const padOffer = padLines[0];
const padSubtotal = padOffer?.linePriceMinor == null ? "Pricing pending" : formatMoney(padOffer.linePriceMinor);
const repairReportReference = "SCD-458-BR01";

type Configuration = "factory" | "unknown" | "conversion";
type ReplayState = {
  configuration: Configuration;
  changeConfiguration: (configuration: Configuration) => void;
  cart: boolean;
  quote: boolean;
  shopDraft: boolean;
  appointmentTime: string;
  setAppointmentTime: (time: string) => void;
  addCart: () => void;
  prepareQuote: () => void;
  prepareShop: () => void;
};
const ReplayContext = createContext<ReplayState>({
  configuration: "factory", changeConfiguration() {}, cart: false, quote: false, shopDraft: false,
  appointmentTime: "10:30 a.m.", setAppointmentTime() {},
  addCart() {}, prepareQuote() {}, prepareShop() {},
});

export function ProductReplay({ children }: { children: ReactNode }) {
  const [configuration, setConfiguration] = useState<Configuration>("factory");
  const [appointmentTime, setAppointmentTime] = useState("10:30 a.m.");
  const [manual, setManual] = useState({ cart: false, quote: false, shop: false });
  const supported = configuration === "factory";
  return <ReplayContext.Provider value={{
    configuration,
    changeConfiguration(next) {
      if (next === configuration) return;
      setConfiguration(next);
      setManual({ cart: false, quote: false, shop: false });
    },
    cart: supported && manual.cart,
    quote: supported && manual.quote,
    shopDraft: supported && manual.shop,
    appointmentTime, setAppointmentTime,
    addCart: () => setManual(current => ({ ...current, cart: true })),
    prepareQuote: () => setManual(current => ({ ...current, cart: true, quote: true })),
    prepareShop: () => setManual(current => ({ ...current, shop: true })),
  }}>{children}</ReplayContext.Provider>;
}

export function VehiclePassportReplay() {
  return <div className="product-replay">
    <div className="agent-vehicle-passport">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Red Ferrari 458 Italia" width={360} height={240} sizes="(max-width: 650px) 90vw, 260px" />
      <PassportCard view={{ title: "Vehicle Passport", status: "Vehicle on file", logoUrl: null, source: null, fields: [
      { label: "Vehicle", value: car.label }, { label: "VIN", value: fitmentFixture.vehicle.vinLabel },
      { label: "Odometer", value: miles(car.mileage) }, { label: "Factory record", value: "Carbon-ceramic front brakes" },
      { label: "Model specification", value: "4.5L V8 · rear-wheel drive" },
      { label: "Demo maintenance health", value: `${getMaintenanceHealth(car.mileage, [maintenanceRule], sampleHistory).score}/100` },
    ] }} />
    </div>
  </div>;
}

export function VehicleConfigurationReplay() {
  const [showBuild, setShowBuild] = useState(false);
  const { configuration, changeConfiguration } = useContext(ReplayContext);
  return <div className="product-replay">
    <div className="commerce-controls" role="group" aria-label="Vehicle record view">
      <button type="button" aria-pressed={!showBuild} onClick={() => setShowBuild(false)}>Configuration</button>
      <button type="button" aria-pressed={showBuild} onClick={() => setShowBuild(true)}>Recorded modifications</button>
    </div>
    {showBuild ? <BuildSheetPanel rows={[{ id: "factory-brakes", categoryLabel: "Brakes", partLabel: "Factory carbon-ceramic package", detailLabel: "Inspection confirmed · no conversion recorded", source: "MANUAL" }]} performance={{ stockHorsepowerLabel: "Unavailable", stockTorqueLabel: "Unavailable", currentHorsepowerLabel: "Unavailable", currentTorqueLabel: "Unavailable", horsepowerGainLabel: null, torqueGainLabel: null }} /> : <ConfigurationExplorer initialRevision={configuration === "conversion" ? 1 : 0} onRevisionChange={revision => changeConfiguration(revision === 0 ? "factory" : revision === 1 ? "conversion" : "unknown")} />}
    <div className="home-actions">
      <a className="home-button home-secondary" href="#brain" data-cta="vehicle_history">View service history</a>
      <a className="home-button home-secondary" href="#capabilities" data-cta="vehicle_maintenance">Check maintenance</a>
    </div>
  </div>;
}

export function MaintenanceReplay() {
  const [showHistory, setShowHistory] = useState(false);
  const due = getMaintenanceSummary(maintenanceRule, car.mileage, sampleHistory);
  return <div className="product-replay">
    <div className="commerce-controls" role="group" aria-label="Service dashboard view">
      <button type="button" aria-pressed={!showHistory} onClick={() => setShowHistory(false)}>Upcoming service</button>
      <button type="button" aria-pressed={showHistory} onClick={() => setShowHistory(true)}>Past service</button>
    </div>
    {showHistory ? <ServiceRecordsPanel records={projectServiceRecordRows(sampleHistory)} /> :
      <MaintenancePanel {...due} serviceName={maintenanceRule.serviceName} description="5,000-mile maintenance interval" health={getMaintenanceHealth(car.mileage, [maintenanceRule], sampleHistory)} />}
    <a className="home-button home-secondary" href="/developers/workflows?workflow=service-shop">Review service options</a>
  </div>;
}

export function RepairReplay() {
  return <article className="commerce-board product-replay agent-repair-report" aria-label="SupercarDash repair report">
    <div className="commerce-board-label"><span>SupercarDash repair report · {repairReportReference}</span><span>Ready for review</span></div>
    <h3 className="agent-repair-title"><span aria-hidden="true">▤</span> Front Brake Repair Report</h3>
    <p>{car.label} · {miles(car.mileage)} · {fitmentFixture.vehicle.vinLabel}</p>
    <p>Technician finding: replace the front pads and rotors. Confirm the installed brake package before ordering.</p>
    <ul className="pilot-list" aria-label="Repair requirements">
      {sampleSolution.requirements.map(item => <li key={item.component}>
        <strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
        <span>{item.relationship === "OPTIONAL" ? "Confirm hardware with the shop" : "Required for this job"}</span>
      </li>)}
    </ul>
    <p className="commerce-note">Confirm companion hardware with the shop before ordering.</p>
    <a className="home-button home-primary" href="#ecosystem">Book service</a>
  </article>;
}

export function PartsAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "parts" : "fitmentHold"} visuals={{ parts: <PartsReplay allowCart /> }} />;
}

export function BookingAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "booking" : "bookingHold"} visuals={{ parts: <PartsReplay />, shops: <ShopMatches /> }} />;
}

function SampleCartLines() {
  return <ul className="pilot-list agent-cart-lines" aria-label="Cart items">
    {padLines.map(line => <li key={line.reference}>
      <div><strong>{pilotRequirementLabel(line.component)}</strong><small>{line.reference} · {line.units} required · {demoSupplier}</small></div>
      <span>{line.packagesNeeded} pack{line.packagesNeeded === 1 ? "" : "s"} · {line.packagePriceMinor == null ? "Price pending" : formatMoney(line.packagePriceMinor) + " each"}</span>
      <strong>{line.linePriceMinor == null ? "Pending" : formatMoney(line.linePriceMinor)}</strong>
    </li>)}
  </ul>;
}

export function PartsReplay({ allowCart = false }: { allowCart?: boolean } = {}) {
  const { configuration, changeConfiguration, cart, addCart } = useContext(ReplayContext);
  const supported = configuration === "factory";
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Supplier offer · demonstration pricing</span></div>
    <div className="agent-offer-header">
      <Image src="/images/admin-test/parts/brake-kit-v1.png" alt="Illustrative brake kit" width={112} height={76} />
      <div><strong>{demoSupplier}</strong><p>{supported ? `${padSubtotal} parts subtotal` : "Pricing pending fitment"}</p></div>
    </div>
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {([["factory", "Factory brakes"], ["unknown", "Configuration unknown"], ["conversion", "Steel conversion"]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={configuration === value} onClick={() => changeConfiguration(value)}>{label}</button>)}
    </div>
    <ul className="pilot-list product-replay-parts" aria-label="Job parts">
      {sampleSolution.requirements.filter(item => item.component === "front brake pads").map(item => {
        const candidate = item.candidates.find(part => part.reference === item.selected);
        return <li key={item.component}>
          <CategoryLineIcon slug="brakes" />
          <div><strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
            <small>{supported && candidate ? candidate.reference : "Application to confirm"}</small></div>
          <span>{item.relationship === "OPTIONAL" ? "Optional · confirm if required" : supported && candidate ? "Fixture fitment supported" : "Needs evidence"}
            {supported && candidate?.commerce.packagePriceMinor != null && <small>{formatMoney(candidate.commerce.packagePriceMinor)} / pack{candidate.commerce.packagesAvailable !== null && ` · ${candidate.commerce.packagesAvailable} in demo inventory`}</small>}
          </span>
        </li>;
      })}
    </ul>
    <p className="commerce-note" aria-live="polite">{supported ? "Supplier price and stock require confirmation." : configuration === "unknown" ? "Which brake package is installed?" : "Supplier application required for the conversion."}</p>
    <div className="home-actions">
      {allowCart && supported && !cart && <button className="home-button home-primary" type="button" onClick={addCart}><span aria-hidden="true">＋ </span>Add to cart</button>}
    </div>
    {allowCart && cart && <><p role="status">I’ve added the parts to your draft cart.</p><div data-product="cart"><CartReplay /></div></>}
  </div>;
}

function CartReplay() {
  const { cart, quote, addCart, prepareQuote } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <h3>Front brake pads · draft cart</h3>
    {cart && <SampleCartLines />}
    <div className="product-replay-bar" role="status">
      <div><strong>{cart ? padSubtotal : "Basket needs confirmation"}</strong><small>{quote ? "Draft parts quote · final pricing pending" : "Parts subtotal · labor and tax excluded"}</small></div>
    </div>
    <div className="agent-next-actions">
      {!cart && <button type="button" className="home-button home-primary" onClick={addCart}>Confirm basket</button>}
      {cart && !quote && <button type="button" className="home-button home-secondary" onClick={prepareQuote}>Prepare quote</button>}
      {cart && <a className="home-button home-secondary" href="#ecosystem" data-cta="cart_find_shop">Find a service shop</a>}
    </div>
  </div>;
}

function ShopMatches() {
  const { cart, shopDraft, prepareShop, appointmentTime, setAppointmentTime } = useContext(ReplayContext);
  return <div className="commerce-board product-replay agent-service-preview">
    <section>
      <div className="agent-offer-header">
        <Image src="/images/garage-home-hero.png" alt="Illustrative automotive service setting" width={112} height={76} />
        <div><h3>{demoShop}</h3>
          <p>Fictional shop · 100 Example Lane, New York, NY (hypothetical address)</p>
          <p>Front axle brake-kit service</p>
        </div>
      </div>
    </section>
    <section>
      <h3>{shopDraft ? "Booking review" : "Appointment"}</h3>
      <p>{car.label} · Front pads and rotors</p>
      <p><strong>January 8, 2027</strong> · {demoShop}</p>
      <p>Repair report attached to draft · {repairReportReference}</p>
      {shopDraft ? <div data-product="booking" className="agent-review-summary">
        <p>{appointmentTime} ET · {cart ? `${padSubtotal} draft parts subtotal. ` : ""}Labor and taxes pending.</p>
        <p role="status">Draft prepared for shop review. No request sent.</p>
      </div> : <>
        <label>Demo appointment time <select value={appointmentTime} onChange={event => setAppointmentTime(event.target.value)}>
          <option>10:30 a.m.</option><option>2:00 p.m.</option>
        </select> ET</label>
        <p>Illustrative time. Shop availability and labor pricing require confirmation.</p>
        <button className="home-button home-primary" type="button" onClick={prepareShop}>Book service</button>
      </>}
    </section>
  </div>;
}

export function HistoryReplay() {
  return <ServiceRecordsPanel records={projectServiceRecordRows([completion, ...sampleHistory])} />;
}

export function HistoryRecordUpdate() {
  return <div className="product-replay-bar">
    <div><strong>Configuration record updated</strong><small>Front pads and rotors · technician sign-off at {miles(car.mileage)}</small></div>
    <a className="home-button home-secondary" href="#capabilities" data-cta="history_next_service">Check the next service</a>
  </div>;
}
