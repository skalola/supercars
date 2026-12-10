"use client";

import Image from "next/image";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { BuildSheetPanel } from "@/components/vehicle-workspace/BuildSheetPanel";
import { MaintenancePanel } from "@/components/vehicle-workspace/MaintenancePanel";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ServiceRecordsPanel } from "@/components/vehicle-workspace/ServiceRecordsPanel";
import { getMaintenanceHealth, getMaintenanceSummary } from "@/modules/maintenance/domain/maintenance-health";
import { projectServiceRecordRows, type ServiceRecordSource } from "@/modules/service-intelligence/presentation/service-records";
import { buildPilotCase, miles, pilotRequirementLabel, pilotVehicles } from "./pilot-workflow";
import { AgentProductScene, type AgentEvent } from "./AgentConversation";
import { AgentAction } from "./AgentAction";
import { ConfigurationExplorer } from "./VehicleDiagrams";

const car = pilotVehicles[0];
const maintenanceRule = { serviceName: "Engine air filter service", intervalMiles: 5000, intervalMonths: null };
const sampleHistory: ServiceRecordSource[] = [
  { id: "inspection", serviceDate: "2026-12-05T12:00:00Z", mileage: car.mileage, shopName: "Service team", description: "Front axle inspection · pad and rotor replacement confirmed", cost: null },
  { id: "filter", serviceDate: "2026-07-10T12:00:00Z", mileage: car.lastService, shopName: "Service team", description: "[Engine air filter service] Filter replaced", cost: null },
];
const completion: ServiceRecordSource = { id: "sign-off", serviceDate: "2026-12-06T12:00:00Z", mileage: car.mileage, shopName: "Service team", description: "Front pads and rotors replaced · technician sign-off reviewed", cost: null };
const sampleSolution = buildPilotCase(car, "repair", true).solution;
const formatMoney = (minor: number, currency = "USD") => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
const demoShop = "Example Brake Workshop";
const padRequirement = sampleSolution.requirements.find(item => item.component === "front brake pads");
const retailerFixtures = [
  { reference: "DEMO-458-PAD-A", classification: "OEM example", retailer: "Apex Heritage Parts" },
  { reference: "DEMO-458-PAD-B", classification: "Aftermarket example", retailer: "Cornerline Motorsport Supply" },
] as const;

export const demoPadOffers = retailerFixtures.flatMap(fixture => {
  const result = padRequirement?.candidates.find(candidate => candidate.reference === fixture.reference);
  if (!result || result.fitment.status !== "SUPPORTED") return [];
  const { commerce } = result;
  if (commerce.packagePriceMinor == null || commerce.packagesNeeded == null || commerce.linePriceMinor == null) return [];
  return [{ ...fixture, brand: result.brand, evidence: result.fitment.status, checkedAt: commerce.checkedAt,
    price: commerce.packagePriceMinor, packages: commerce.packagesNeeded, unitsPerPackage: commerce.unitsPerPackage,
    availablePacks: commerce.packagesAvailable, total: commerce.linePriceMinor, currency: commerce.currency ?? "USD" }];
});

type PadOffer = (typeof demoPadOffers)[number];
const fulfillmentOptions = {
  pickup: { name: "Store pickup", fee: 0 },
  delivery: { name: "Standard delivery", fee: 1200 },
} as const;
type Fulfillment = keyof typeof fulfillmentOptions;
type CommerceEvent =
  | { kind: "cart"; offer: PadOffer }
  | { kind: "checkout" }
  | { kind: "receipt"; fulfillment: Fulfillment }
  | { kind: "booking"; day: number; time: string; offer?: PadOffer };

export function PadIllustration({ alternative = false }: { alternative?: boolean }) {
  const plate = alternative ? "#b64442" : "#708095";
  return <svg viewBox="0 0 220 138" role="img" aria-label={alternative ? "Illustrated aftermarket brake pads" : "Illustrated OEM-style brake pads"}>
    <ellipse cx="111" cy="107" rx="82" ry="13" fill="#05101c" opacity=".7" />
    <g transform="translate(65 12) rotate(11 60 45)">
      <path d="M4 38L15 38 24 24Q58 10 112 22L127 34H138V62H126L116 74Q69 57 23 75L12 62H4Z" fill={plate} stroke="#a9b7c9" />
      <path d="M25 34Q68 19 112 31L120 55Q69 45 22 60Z" fill="#303740" stroke="#8794a4" />
      {alternative && <path d="M62 28L59 51M79 27L76 50" stroke="#111922" strokeWidth="4" />}
    </g>
    <g transform="translate(19 33) rotate(-9 66 45)">
      <path d="M4 38L15 38 24 24Q58 10 112 22L127 34H138V62H126L116 74Q69 57 23 75L12 62H4Z" fill={plate} stroke="#a9b7c9" />
      <path d="M25 34Q68 19 112 31L120 55Q69 45 22 60Z" fill="#3b424c" stroke="#b0bac7" />
      {alternative && <path d="M55 28L52 53M83 27L80 51" stroke="#161d26" strokeWidth="4" />}
      {!alternative && <circle cx="68" cy="39" r="3" fill="#afbbc7" />}
    </g>
  </svg>;
}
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
  confirmedBrakes: Configuration | null;
  confirmBrakes: (configuration: Configuration) => void;
  events: readonly CommerceEvent[];
  selectedOffer: number;
  selectOffer: (index: number) => void;
  appointmentDay: number;
  chooseAppointmentDay: (day: number) => void;
  appointmentTime: string;
  setAppointmentTime: (time: string) => void;
  addCart: () => void;
  reviewCheckout: () => void;
  confirmCheckout: (fulfillment: Fulfillment) => void;
  prepareShop: () => void;
};
const ReplayContext = createContext<ReplayState>({
  configuration: "factory", changeConfiguration() {}, confirmedBrakes: null, confirmBrakes() {}, events: [], selectedOffer: 0, selectOffer() {},
  appointmentDay: 0, chooseAppointmentDay() {}, appointmentTime: appointments[0].times[0], setAppointmentTime() {},
  addCart() {}, reviewCheckout() {}, confirmCheckout() {}, prepareShop() {},
});

export function ProductReplay({ children, sampleFactoryBrakes = false }: { children: ReactNode; sampleFactoryBrakes?: boolean }) {
  const [configuration, setConfiguration] = useState<Configuration>("factory");
  const [appointmentDay, setAppointmentDay] = useState(0);
  const [appointmentTime, setAppointmentTime] = useState<string>(appointments[0].times[0]);
  const [confirmedBrakes, setConfirmedBrakes] = useState<Configuration | null>(sampleFactoryBrakes ? "factory" : null);
  const [events, setEvents] = useState<CommerceEvent[]>([]);
  const [selectedOffer, selectOffer] = useState(0);
  function changeConfiguration(next: Configuration) {
    if (next === configuration) return;
    setConfiguration(next);
    setConfirmedBrakes(null);
    setEvents([]);
    selectOffer(0);
  }
  return <ReplayContext.Provider value={{
    configuration, confirmedBrakes, changeConfiguration,
    confirmBrakes(next) {
      changeConfiguration(next);
      setConfirmedBrakes(next);
    },
    events, selectedOffer, selectOffer,
    appointmentDay, appointmentTime, setAppointmentTime,
    chooseAppointmentDay(day) {
      setAppointmentDay(day);
      setAppointmentTime(appointments[day].times[0]);
    },
    addCart() {
      const offer = demoPadOffers[selectedOffer];
      if (configuration !== "factory" || !offer) return;
      setEvents(current => current.some(event => event.kind === "cart") ? current : [...current, { kind: "cart", offer }]);
    },
    reviewCheckout() {
      setEvents(current => current.some(event => event.kind === "cart") && !current.some(event => event.kind === "checkout")
        ? [...current, { kind: "checkout" }] : current);
    },
    confirmCheckout(fulfillment) {
      setEvents(current => current.some(event => event.kind === "checkout") && !current.some(event => event.kind === "receipt")
        ? [...current, { kind: "receipt", fulfillment }] : current);
    },
    prepareShop() {
      if (configuration !== "factory") return;
      setEvents(current => current.some(event => event.kind === "booking") ? current : [...current, { kind: "booking", day: appointmentDay, time: appointmentTime, offer: current.find(event => event.kind === "cart")?.offer }]);
    },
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
      <a className="agent-action" data-action="suggestion" href="#brain" data-cta="vehicle_history">View service history</a>
      <a className="agent-action" data-action="suggestion" href="#capabilities" data-cta="vehicle_maintenance">Check maintenance</a>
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
    <a className="agent-action" data-action="document" href="#verification">Find compatible parts</a>
  </article>;
}

const brakeChoices = [
  { value: "factory", label: "Factory brakes", answer: "It still has the factory carbon-ceramic brakes.", reply: "Both offers match the recorded factory brake package. Compare the total for four pads." },
  { value: "conversion", label: "Steel conversion", answer: "The car was converted to steel brakes.", reply: "Supplier application required for the conversion." },
  { value: "unknown", label: "Configuration unknown", answer: "I’m not sure which brakes are installed.", reply: "Check the build record or ask the shop to identify the installed brake package before ordering." },
] as const;

function BrakeChoices() {
  const { configuration, confirmedBrakes, events, confirmBrakes } = useContext(ReplayContext);
  return <div className="reply-choices" role="group" aria-label="Brake configuration">
    {brakeChoices.map(({ value, label }) => <AgentAction key={value} kind="suggestion" aria-pressed={confirmedBrakes === value}
      disabled={events.some(event => event.kind === "cart") || (events.length > 0 && value !== configuration)} onClick={() => confirmBrakes(value)}>{label}</AgentAction>)}
  </div>;
}

export function PartsAgentScene() {
  const { confirmedBrakes, events } = useContext(ReplayContext);
  const cart = events.find(event => event.kind === "cart");
  const checkout = events.some(event => event.kind === "checkout");
  const receipt = events.find(event => event.kind === "receipt");
  const choice = brakeChoices.find(item => item.value === confirmedBrakes);
  const replies: AgentEvent[] = choice ? [{ question: choice.answer, reply: choice.reply, visual: "parts" }] : [];
  if (cart) replies.push({
    question: `Add the ${cart.offer.classification.toLowerCase()} to my cart.`,
    reply: "I’ve added the selected pads to your draft cart.", visual: "cart",
  });
  if (checkout) replies.push({
    question: "Review my checkout.",
    reply: "Review the parts, choose how to receive them, and confirm the sample order here.", visual: "checkout",
  });
  if (receipt) replies.push({
    question: "Confirm the demo order.",
    reply: "Demo order confirmed. No payment was taken and no order was sent.", visual: "receipt",
  });
  return <AgentProductScene scene="parts"
    visuals={{
      brakeChoice: <BrakeChoices />,
      parts: confirmedBrakes === "factory" && <PartsReplay />,
      cart: cart && <CartReplay offer={cart.offer} />,
      checkout: cart && checkout && <CheckoutReplay offer={cart.offer} receipt={receipt} />,
      receipt: cart && receipt && <ReceiptReplay offer={cart.offer} fulfillment={receipt.fulfillment} />,
    }}
    events={replies} />;
}

export function BookingAgentScene() {
  const { configuration, events } = useContext(ReplayContext);
  const booking = events.find(event => event.kind === "booking");
  return <AgentProductScene scene={configuration === "factory" ? "booking" : "bookingHold"}
    visuals={{ parts: <BrakeChoices />, shops: <ShopMatches />, booking: booking && <BookingReview booking={booking} /> }}
    events={events.flatMap(event => event.kind === "booking" ? [{
      question: `Review ${appointments[event.day].day} at ${event.time} Eastern.`,
      reply: "Your service request is ready for review with the vehicle details and repair report.", visual: "booking" as const,
    }] : [])} />;
}

function PartsReplay() {
  const { events, selectedOffer, selectOffer, addCart } = useContext(ReplayContext);
  const cart = events.find(event => event.kind === "cart");
  return <div className="product-replay">
    <div className="agent-offer-gallery reply-offers" role="group" aria-label="Front pad offers">
      {demoPadOffers.map((option, index) => {
        const selected = selectedOffer === index;
        return <article key={option.reference} className="reply-offer-card" data-selected={selected}>
          <button type="button" className="reply-offer-select" aria-label={`Select ${option.classification}`}
          aria-pressed={selected} disabled={Boolean(cart)} onClick={() => selectOffer(index)}>
          <PadIllustration alternative={index === 1} />
          <span className="reply-offer-facts">
            <strong>{option.classification} front pads</strong>
            <span>{formatMoney(option.total, option.currency)} <small>· {option.packages} packs</small></span>
            <small>{option.retailer}</small>
          </span>
          <span className="reply-offer-indicator" aria-hidden="true">{selected ? "✓ Selected" : "Select"}</span>
          </button>
          {selected && <div className="reply-offer-card-actions">
            <details><summary>Why this fits</summary><p>{option.reference} · {formatMoney(option.price, option.currency)} per pack of {option.unitsPerPackage}. Fits the factory carbon-ceramic configuration in the demo catalog.</p></details>
            {!cart && <AgentAction kind="cart" onClick={addCart}>Add to draft cart</AgentAction>}
          </div>}
        </article>;
      })}
    </div>
    <small className="reply-demo-note">Illustrative retailer offers and pricing.</small>
    <a className="agent-action" href="/developers/playground?mode=api&amp;sample=fitment" data-cta="fitment_api_example">Try a fitment example in the API console</a>
  </div>;
}

function CartReplay({ offer }: { offer: PadOffer }) {
  const { events, reviewCheckout } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <h3>Front brake pads · draft cart</h3>
    <ul className="pilot-list agent-cart-lines" aria-label="Cart items"><li>
      <div><strong>{offer.classification} front pads</strong><small>{offer.reference} · {offer.retailer}</small></div>
      <span>{offer.packages} packs · {formatMoney(offer.price, offer.currency)} each</span>
      <strong>{formatMoney(offer.total, offer.currency)}</strong>
    </li></ul>
    <p><strong>Subtotal {formatMoney(offer.total, offer.currency)}</strong></p>
    <div className="reply-choices">
      {!events.some(event => event.kind === "checkout") && <AgentAction kind="cart" onClick={reviewCheckout}>Review checkout</AgentAction>}
      {!events.some(event => event.kind === "receipt") && <a className="agent-action" data-action="suggestion" href="#ecosystem" data-cta="cart_find_shop">Find a service shop</a>}
    </div>
  </div>;
}

function CheckoutReplay({ offer, receipt }: { offer: PadOffer; receipt?: Extract<CommerceEvent, { kind: "receipt" }> }) {
  const [fulfillment, setFulfillment] = useState<Fulfillment>("pickup");
  const { confirmCheckout } = useContext(ReplayContext);
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  const option = fulfillmentOptions[receipt?.fulfillment ?? fulfillment];

  return <section className="commerce-board product-replay agent-checkout" aria-labelledby="demo-checkout-title">
    <h3 id="demo-checkout-title" ref={title} tabIndex={-1}>Review demo checkout</h3>
    <p>{offer.retailer} · {offer.packages} packs of {offer.classification.toLowerCase()} front pads</p>
    {!receipt && <fieldset className="agent-fulfillment">
      <legend>Fulfillment</legend>
      {(Object.keys(fulfillmentOptions) as Fulfillment[]).map(method => <label key={method}>
        <input type="radio" name="demo-fulfillment" checked={fulfillment === method} onChange={() => setFulfillment(method)} />
        {fulfillmentOptions[method].name} · {formatMoney(fulfillmentOptions[method].fee, offer.currency)}
      </label>)}
    </fieldset>}
    <dl className="agent-checkout-totals">
      <dt>Parts subtotal</dt><dd>{formatMoney(offer.total, offer.currency)}</dd>
      <dt>{option.name}</dt><dd>{formatMoney(option.fee, offer.currency)}</dd>
      <dt><strong>Demo total</strong></dt><dd><strong>{formatMoney(offer.total + option.fee, offer.currency)}</strong></dd>
    </dl>
    {!receipt && <>
      <small>Simulated checkout. Taxes are excluded. No payment details needed.</small>
      <AgentAction kind="cart" onClick={() => confirmCheckout(fulfillment)}>Confirm demo order</AgentAction>
    </>}
  </section>;
}

function ReceiptReplay({ offer, fulfillment }: { offer: PadOffer; fulfillment: Fulfillment }) {
  const option = fulfillmentOptions[fulfillment];
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, []);
  return <section className="commerce-board product-replay agent-checkout" aria-labelledby="demo-receipt-title">
    <h3 ref={title} tabIndex={-1} id="demo-receipt-title">Demo order confirmation</h3>
    <p>{offer.packages} packs · {offer.retailer} · {option.name}</p>
    <p><strong>{formatMoney(offer.total + option.fee, offer.currency)}</strong> demo total</p>
    <a className="agent-action" data-action="suggestion" href="#ecosystem">Find a service shop</a>
  </section>;
}

function ShopMatches() {
  const { events, prepareShop, appointmentDay, chooseAppointmentDay, appointmentTime, setAppointmentTime } = useContext(ReplayContext);
  const choice = appointments[appointmentDay];
  const shopDraft = events.some(event => event.kind === "booking");
  return <div className="product-replay agent-service-preview">
    <section className="agent-offer-header">
      <Image src="/images/garage-home-hero.png" alt="Illustrative automotive service setting" width={112} height={76} />
      <div><h3>{demoShop}</h3><p>{demoAddress} · Fictional location</p><p>Front axle brake-kit service · Report {repairReportReference}</p></div>
    </section>
    <section>
      <h3>January 2027</h3>
      <div className="agent-appointment-days" role="group" aria-label="Appointment date">
        {appointments.map(({day, date}, index) => <AgentAction key={date} kind="date" disabled={shopDraft} aria-pressed={index === appointmentDay}
          onClick={() => chooseAppointmentDay(index)}><span>{day}</span><strong>{date}</strong></AgentAction>)}
      </div>
      <div className="agent-appointment-times" role="group" aria-label="Appointment times, Eastern time">
        {choice.times.map(time => <AgentAction key={time} kind="time" disabled={shopDraft} aria-pressed={time === appointmentTime} onClick={() => setAppointmentTime(time)}>{time}</AgentAction>)}
      </div>
      <div className="reply-action-row">
        <div className="reply-action-context">
          <strong>{choice.day}, January {choice.date} · {appointmentTime} ET</strong>
          <small>Front pads and rotors · Illustrative availability</small>
        </div>
        {!shopDraft && <AgentAction kind="confirm" onClick={prepareShop}>Review appointment</AgentAction>}
      </div>
    </section>
  </div>;
}

function BookingReview({ booking }: { booking: Extract<CommerceEvent, { kind: "booking" }> }) {
  const { offer } = booking;
  const choice = appointments[booking.day];
  return <div className="commerce-board product-replay">
    <h3>Booking review</h3>
    <p>{car.label} · Front pads and rotors</p>
    <p>{demoShop} · {demoAddress}</p>
    <p>{choice.day}, January {choice.date}, 2027 · {booking.time} ET</p>
    <p>Repair report attached · {repairReportReference}</p>
    {offer && <p>{formatMoney(offer.total, offer.currency)} draft parts subtotal. Labor and taxes pending.</p>}
    <p role="status">Draft prepared for shop review. No request sent.</p>
  </div>;
}

export function HistoryReplay() {
  return <ServiceRecordsPanel records={projectServiceRecordRows([completion, ...sampleHistory])} />;
}

export function HistoryRecordUpdate() {
  return <div className="product-replay-bar">
    <div><strong>Configuration record updated</strong><small>Front pads and rotors · technician sign-off at {miles(car.mileage)}</small></div>
    <a className="agent-action" data-action="suggestion" href="#capabilities" data-cta="history_next_service">Check the next service</a>
  </div>;
}
