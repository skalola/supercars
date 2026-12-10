"use client";

import Image from "next/image";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BuildSheetPanel } from "@/components/vehicle-workspace/BuildSheetPanel";
import { MaintenancePanel } from "@/components/vehicle-workspace/MaintenancePanel";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ServiceRecordsPanel } from "@/components/vehicle-workspace/ServiceRecordsPanel";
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
const padProduct = sampleSolution.requirements.flatMap(item => item.candidates).find(candidate => candidate.reference === padOffer?.reference);
const padSubtotal = padOffer?.linePriceMinor == null ? "Pricing pending" : formatMoney(padOffer.linePriceMinor);
const repairReportReference = "SCD-458-BR01";
const demoAddress = "100 Example Lane, New York, NY";
const appointments = [
  { day: "Friday", date: 8, times: ["10:30 a.m.", "2:00 p.m."] },
  { day: "Saturday", date: 9, times: ["9:00 a.m.", "11:30 a.m."] },
  { day: "Monday", date: 11, times: ["8:30 a.m.", "1:00 p.m."] },
] as const;

type Configuration = "factory" | "unknown" | "conversion";
type ReplayState = {
  configuration: Configuration;
  changeConfiguration: (configuration: Configuration) => void;
  cart: boolean;
  quote: boolean;
  shopDraft: boolean;
  appointmentDay: number;
  chooseAppointmentDay: (day: number) => void;
  appointmentTime: string;
  setAppointmentTime: (time: string) => void;
  addCart: () => void;
  prepareQuote: () => void;
  prepareShop: () => void;
};
const ReplayContext = createContext<ReplayState>({
  configuration: "factory", changeConfiguration() {}, cart: false, quote: false, shopDraft: false,
  appointmentDay: 0, chooseAppointmentDay() {}, appointmentTime: appointments[0].times[0], setAppointmentTime() {},
  addCart() {}, prepareQuote() {}, prepareShop() {},
});

export function ProductReplay({ children }: { children: ReactNode }) {
  const [configuration, setConfiguration] = useState<Configuration>("factory");
  const [appointmentDay, setAppointmentDay] = useState(0);
  const [appointmentTime, setAppointmentTime] = useState<string>(appointments[0].times[0]);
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
    appointmentDay, appointmentTime, setAppointmentTime,
    chooseAppointmentDay(day) {
      setAppointmentDay(day);
      setAppointmentTime(appointments[day].times[0]);
    },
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
  const { configuration, cart } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "parts" : "fitmentHold"}
    visuals={{ parts: <PartsReplay allowCart />, cart: <CartReplay /> }}
    followup={cart ? { question: "Add those to my cart.", reply: "The front pads are in your draft cart.", visual: "cart" } : undefined} />;
}

export function BookingAgentScene() {
  const { configuration, shopDraft, appointmentDay, appointmentTime } = useContext(ReplayContext);
  const choice = appointments[appointmentDay];
  return <AgentProductScene scene={configuration === "factory" ? "booking" : "bookingHold"}
    visuals={{ parts: <PartsReplay />, shops: <ShopMatches />, booking: <BookingReview /> }}
    followup={shopDraft ? { question: `Book ${choice.day} at ${appointmentTime} Eastern.`, reply: "Your service request is ready for review with the vehicle details and repair report.", visual: "booking" } : undefined} />;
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
    {supported && padOffer && <div className="agent-shopping-result">
      <Image src="/images/admin-test/parts/brake-kit-v1.png" alt="Illustrative brake kit" width={112} height={96} />
      <div>
        <h3>Front brake pads</h3>
        <strong>{padOffer.packagePriceMinor == null ? "Pricing pending" : `${formatMoney(padOffer.packagePriceMinor)} / pack`}</strong>
        <p>Demonstration retailer · {demoSupplier}</p>
        <p>{padProduct?.brand && `${padProduct.brand} · `}{padOffer.reference} · {padOffer.units} pads · {padOffer.packagesNeeded} packs</p>
        <p>Fits the recorded factory carbon-ceramic configuration in this catalog fixture.</p>
        {allowCart && !cart && <button className="home-button home-primary" type="button" onClick={addCart}>Add to cart</button>}
      </div>
    </div>}
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {([[ "factory", "Factory brakes"], ["unknown", "Configuration unknown"], ["conversion", "Steel conversion"]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={configuration === value} onClick={() => changeConfiguration(value)}>{label}</button>)}
    </div>
    {!supported && <p className="commerce-note" aria-live="polite">{configuration === "unknown" ? "Which brake package is installed?" : "Supplier application required for the conversion."}</p>}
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
  const { shopDraft, prepareShop, appointmentDay, chooseAppointmentDay, appointmentTime, setAppointmentTime } = useContext(ReplayContext);
  const choice = appointments[appointmentDay];
  return <div className="commerce-board product-replay agent-service-preview">
    <section className="agent-offer-header">
      <Image src="/images/garage-home-hero.png" alt="Illustrative automotive service setting" width={112} height={76} />
      <div><h3>{demoShop}</h3><p>{demoAddress} · Fictional location</p><p>Front axle brake-kit service · Report {repairReportReference}</p></div>
    </section>
    <section>
      <h3>January 2027</h3>
      <div className="agent-appointment-days commerce-controls" role="group" aria-label="Appointment date">
        {appointments.map(({day, date}, index) => <button key={date} disabled={shopDraft} type="button" aria-pressed={index === appointmentDay}
          onClick={() => chooseAppointmentDay(index)}>{day} {date}</button>)}
      </div>
      <label>Demo appointment time <select disabled={shopDraft} value={appointmentTime} onChange={event => setAppointmentTime(event.target.value)}>
        {choice.times.map(time => <option key={time}>{time}</option>)}
      </select> ET</label>
      <p>{choice.day}, January {choice.date} · {appointmentTime} ET · Front pads and rotors</p>
      <p className="commerce-note">Hypothetical availability. Labor and taxes pending shop review.</p>
      {!shopDraft && <button className="home-button home-primary" type="button" onClick={prepareShop}>Book service</button>}
    </section>
  </div>;
}

function BookingReview() {
  const { cart, appointmentDay, appointmentTime } = useContext(ReplayContext);
  const choice = appointments[appointmentDay];
  return <div className="commerce-board product-replay">
    <h3>Booking review</h3>
    <p>{car.label} · Front pads and rotors</p>
    <p>{demoShop} · {demoAddress}</p>
    <p>{choice.day}, January {choice.date}, 2027 · {appointmentTime} ET</p>
    <p>Repair report attached · {repairReportReference}</p>
    {cart && <p>{padSubtotal} draft parts subtotal. Labor and taxes pending.</p>}
    <p role="status">Draft prepared for shop review. No request sent.</p>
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
