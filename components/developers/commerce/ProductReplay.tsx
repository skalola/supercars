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
import { AgentConversation, AgentProductScene, useAgentScene } from "./AgentConversation";
import { ConfigurationExplorer } from "./VehicleDiagrams";

const car = pilotVehicles[0];
const maintenanceRule = { serviceName: "Engine air filter service", intervalMiles: 5000, intervalMonths: null };
const sampleHistory: ServiceRecordSource[] = [
  { id: "inspection", serviceDate: "2026-12-05T12:00:00Z", mileage: car.mileage, shopName: "Sample service team", description: "Front axle inspection · pad and rotor replacement confirmed", cost: null },
  { id: "filter", serviceDate: "2026-07-10T12:00:00Z", mileage: car.lastService, shopName: "Sample service team", description: "[Engine air filter service] Filter replaced", cost: null },
];
const completion: ServiceRecordSource = { id: "sign-off", serviceDate: "2026-12-06T12:00:00Z", mileage: car.mileage, shopName: "Sample service team", description: "Front pads and rotors replaced · technician sign-off reviewed", cost: null };
const sampleSolution = buildPilotCase(car, "repair", true).solution;
const sampleTotal = sampleSolution.basket?.total;
const currency = sampleTotal?.currency ?? "USD";
const formatMoney = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);

const sampleSubtotal = sampleTotal ? formatMoney(sampleTotal.amountMinor) : "Pricing pending";

type Configuration = "factory" | "unknown" | "conversion";
type ReplayState = {
  configuration: Configuration;
  changeConfiguration: (configuration: Configuration) => void;
  cart: boolean;
  quote: boolean;
  shopDraft: boolean;
  addCart: () => void;
  prepareQuote: () => void;
  prepareShop: () => void;
};
const ReplayContext = createContext<ReplayState>({
  configuration: "factory", changeConfiguration() {}, cart: false, quote: false, shopDraft: false,
  addCart() {}, prepareQuote() {}, prepareShop() {},
});

export function ProductReplay({ children }: { children: ReactNode }) {
  const [configuration, setConfiguration] = useState<Configuration>("factory");
  const [manual, setManual] = useState({ cart: false, quote: false, shop: false });
  const parts = useAgentScene("parts");
  const booking = useAgentScene("booking");
  const supported = configuration === "factory";
  return <ReplayContext.Provider value={{
    configuration,
    changeConfiguration(next) {
      if (next === configuration) return;
      setConfiguration(next);
      setManual({ cart: false, quote: false, shop: false });
      parts.reset();
      booking.reset();
    },
    cart: supported && (manual.cart || parts.hasEvent("cart") || booking.hasEvent("cart")),
    quote: supported && (manual.quote || parts.hasEvent("draft")),
    shopDraft: supported && (manual.shop || booking.hasEvent("draft")),
    addCart: () => setManual(current => ({ ...current, cart: true })),
    prepareQuote: () => setManual(current => ({ ...current, cart: true, quote: true })),
    prepareShop: () => setManual(current => ({ ...current, shop: true })),
  }}>{children}</ReplayContext.Provider>;
}

export function VehicleReplay() {
  const [buildOverride, setShowBuild] = useState<boolean>();
  const { configuration, changeConfiguration } = useContext(ReplayContext);
  const { hasEvent } = useAgentScene();
  const showBuild = buildOverride ?? hasEvent("records");
  return <div className="product-replay" data-evidence-active={hasEvent("vehicle")}>
    <div className="agent-vehicle-passport">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Red Ferrari 458 Italia" width={360} height={240} sizes="(max-width: 650px) 90vw, 260px" />
      <PassportCard view={{ title: "Vehicle Passport", status: "Sample record", logoUrl: null, source: null, fields: [
      { label: "Vehicle", value: car.label }, { label: "Sample VIN", value: fitmentFixture.vehicle.vinLabel },
      { label: "Odometer", value: miles(car.mileage) }, { label: "Factory record", value: "Carbon-ceramic front brakes" },
    ] }} />
    </div>
    <div className="commerce-controls" role="group" aria-label="Vehicle record view">
      <button type="button" aria-pressed={!showBuild} onClick={() => setShowBuild(false)}>Configuration</button>
      <button type="button" aria-pressed={showBuild} onClick={() => setShowBuild(true)}>Recorded modifications</button>
    </div>
    {showBuild ? <BuildSheetPanel rows={[{ id: "factory-brakes", categoryLabel: "Brakes", partLabel: "Factory carbon-ceramic package", detailLabel: "Verified in sample inspection · no conversion recorded", source: "MANUAL" }]} performance={{ stockHorsepowerLabel: "Unavailable", stockTorqueLabel: "Unavailable", currentHorsepowerLabel: "Unavailable", currentTorqueLabel: "Unavailable", horsepowerGainLabel: null, torqueGainLabel: null }} /> : <ConfigurationExplorer initialRevision={configuration === "conversion" ? 1 : 0} onRevisionChange={revision => changeConfiguration(revision === 0 ? "factory" : revision === 1 ? "conversion" : "unknown")} />}
    <div className="home-actions">
      <a className="home-button home-secondary" href="#brain" data-cta="vehicle_history">View service history</a>
      <a className="home-button home-secondary" href="#capabilities" data-cta="vehicle_maintenance">Check maintenance</a>
    </div>
  </div>;
}

export function MaintenanceReplay() {
  const [historyOverride, setShowHistory] = useState<boolean>();
  const { hasEvent } = useAgentScene();
  const showHistory = historyOverride ?? (hasEvent("records") && !hasEvent("recommendation"));
  const due = getMaintenanceSummary(maintenanceRule, car.mileage, sampleHistory);
  return <div className="product-replay">
    <div className="commerce-controls" role="group" aria-label="Service dashboard view">
      <button type="button" aria-pressed={!showHistory} onClick={() => setShowHistory(false)}>Upcoming service</button>
      <button type="button" aria-pressed={showHistory} onClick={() => setShowHistory(true)}>Past service</button>
    </div>
    {showHistory ? <ServiceRecordsPanel records={projectServiceRecordRows(sampleHistory)} /> :
      <MaintenancePanel {...due} serviceName={maintenanceRule.serviceName} description="Sample maintenance schedule · 5,000-mile interval" health={getMaintenanceHealth(car.mileage, [maintenanceRule], sampleHistory)} />}
    <div className="product-replay-bar" data-evidence-active={hasEvent("recommendation")}>
      <div><strong>Front pads and rotors</strong><small>Technician-confirmed sample repair</small></div>
      <div className="agent-next-actions">
        <a className="home-button home-secondary" href="#repair" data-cta="maintenance_repair_replay">View repair details</a>
        <a className="home-button home-secondary" href="#ecosystem" data-cta="maintenance_booking_replay">See booking preparation</a>
      </div>
    </div>
  </div>;
}

export function RepairReplay() {
  const { hasEvent } = useAgentScene();
  return <div className="commerce-board product-replay" data-evidence-active={hasEvent("components")}>
    <div className="commerce-board-label"><span><i /> Technician-confirmed job · {car.model}</span><span>SAMPLE REPAIR</span></div>
    <h3 className="agent-repair-title"><CategoryLineIcon slug="brakes" /> Front pads and rotors</h3>
    <ul className="pilot-list" aria-label="Repair requirements">
      {sampleSolution.requirements.map(item => <li key={item.component}>
        <strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
        <span>{item.relationship === "OPTIONAL" ? "Confirm hardware with the shop" : "Included in the sample job"}</span>
      </li>)}
    </ul>
    <p className="commerce-note">Confirm the installed brake package, companion hardware and shop capability before ordering.</p>
    <a className="home-button home-secondary" href="#verification" data-cta="repair_view_parts">Review parts and fitment</a>
  </div>;
}

export function PartsAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "parts" : "fitmentHold"}><PartsReplay /></AgentProductScene>;
}

export function BookingAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "booking" : "bookingHold"}><BookingReplay /></AgentProductScene>;
}

function SampleCartLines() {
  return <ul className="pilot-list agent-cart-lines" aria-label="Sample cart items">
    {sampleSolution.basket?.lines.map(line => <li key={line.reference}>
      <div><strong>{pilotRequirementLabel(line.component)}</strong><small>{line.reference} · {line.units} required</small></div>
      <span>{line.packagesNeeded} pack{line.packagesNeeded === 1 ? "" : "s"} · {line.packagePriceMinor == null ? "Price pending" : formatMoney(line.packagePriceMinor) + " each"}</span>
      <strong>{line.linePriceMinor == null ? "Pending" : formatMoney(line.linePriceMinor)}</strong>
    </li>)}
  </ul>;
}

export function PartsReplay() {
  const { configuration, changeConfiguration, cart, quote, addCart, prepareQuote } = useContext(ReplayContext);
  const { hasEvent } = useAgentScene();
  const supported = configuration === "factory";
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Parts catalog · {car.model}</span><span>SANDBOX DATA</span></div>
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {([["factory", "Factory brakes"], ["unknown", "Configuration unknown"], ["conversion", "Steel conversion"]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={configuration === value} onClick={() => changeConfiguration(value)}>{label}</button>)}
    </div>
    <ul className="pilot-list product-replay-parts" aria-label="Job parts">
      {sampleSolution.requirements.map((item, index) => {
        const candidate = item.candidates.find(part => part.reference === item.selected);
        const revealed = !supported || cart || (index === 0 ? hasEvent("pads") : hasEvent("components"));
        return <li key={item.component} className="demo-catalog-line" data-revealed={revealed} aria-hidden={!revealed}>
          <CategoryLineIcon slug="brakes" />
          <div><strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
            <small>{supported && candidate ? candidate.reference : "Application to confirm"}</small></div>
          <span>{supported && candidate ? "Sample fitment supported" : item.relationship === "OPTIONAL" ? "Check if required" : "Needs evidence"}
            {supported && candidate?.commerce.packagePriceMinor != null && <small>{formatMoney(candidate.commerce.packagePriceMinor)} / sample pack{candidate.commerce.packagesAvailable !== null && ` · ${candidate.commerce.packagesAvailable} in sample stock`}</small>}
          </span>
        </li>;
      })}
    </ul>
    <p className="commerce-note" aria-live="polite">{supported ? "Factory equipment record and sample catalog agree. Supplier offers and pricing need confirmation." : configuration === "unknown" ? "Which brake package is installed?" : "Supplier application required for the conversion."}</p>
    {cart && <SampleCartLines />}
    <div className="product-replay-bar" data-evidence-active={cart} role="status">
      <div><strong>{cart ? sampleSubtotal : "Sample cart pending"}</strong><small>{quote ? "Draft parts quote · final pricing pending" : "Parts subtotal · labor and tax excluded"}</small></div>
    </div>
    <div className="home-actions">
      <button type="button" className="home-button home-primary" disabled={!supported || cart} onClick={addCart}>{cart ? "Sample cart added" : "Add to sample cart"}</button>
      <button type="button" className="home-button home-secondary" disabled={!supported || quote} onClick={prepareQuote}>{quote ? "Sample quote prepared" : "Prepare sample quote"}</button>
      {cart && <a className="home-button home-secondary" href="#ecosystem" data-cta="cart_find_shop">Find a service shop</a>}
      <a className="home-button home-secondary" href="https://supercardash.com/parts?make=ferrari&model=458-italia" data-cta="demo_public_catalog">Browse live offers</a>
    </div>
  </div>;
}

export function BookingReplay() {
  const { cart, shopDraft, prepareShop } = useContext(ReplayContext);
  const { hasEvent } = useAgentScene();
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Service appointment · {car.model}</span><span>SANDBOX · LOCAL REPLAY</span></div>
    <div className="product-replay-booking">
      <section>
        <h3>Parts cart</h3>
        {cart ? <SampleCartLines /> : <p>Add the brake basket to see the sample cart.</p>}
        <p><strong>{cart ? sampleSubtotal : "Pending"}</strong> sample parts subtotal</p>
        <small>Labor, taxes and final total pending shop review.</small>
      </section>
      <section>
        <h3>Shop review</h3>
        <p>Front axle pads and rotors · brake kit capability required.</p>
        <p>{cart && hasEvent("shop") ? "Sample brake specialist selected" : "Sample service team"} · New York demo location · availability unconfirmed.</p>
        <button className="home-button home-secondary" type="button" disabled={!cart || shopDraft} onClick={prepareShop}>Prepare shop review</button>
        <p className="commerce-note" role="status">{shopDraft ? "Draft prepared for review in this replay. No request sent." : "Appointment requires shop confirmation."}</p>
        {shopDraft && <a className="home-button home-secondary" href="#brain" data-cta="booking_past_records">View past service records</a>}
      </section>
    </div>
  </div>;
}

export function HistoryReplay() {
  const [reviewOverride, setReviewed] = useState<boolean>();
  const { hasEvent } = useAgentScene();
  const reviewed = reviewOverride ?? hasEvent("signed");
  return <div className="product-replay">
    <ServiceRecordsPanel records={projectServiceRecordRows(reviewed ? [completion, ...sampleHistory] : sampleHistory)} />
    <div className="product-replay-bar">
      <div><strong>{reviewed ? "Configuration record updated" : "Factory brake package on record"}</strong>
        <small>{reviewed ? "Later fitment checks can account for the reviewed replacement." : "A draft appointment does not establish completed service."}</small></div>
      <button className="home-button home-secondary" type="button" aria-pressed={reviewed} onClick={() => setReviewed(!reviewed)}>Replay technician sign-off</button>
    </div>
    <a className="home-button home-secondary" href="#capabilities" data-cta="history_next_service">Check the next service</a>
    <p className="commerce-note">Sample records only. Access and retention depend on record and workspace permissions.</p>
  </div>;
}

export function EmbeddedAgentReplay() {
  const [scenario, setScenario] = useState<"retailer" | "embeddedService">("retailer");
  const retailer = scenario === "retailer";
  const { hasEvent } = useAgentScene(scenario);
  const ready = hasEvent(retailer ? "cart" : "draft");
  return <div className="commerce-board product-replay embedded-agent-replay" data-agent-scene={scenario}>
    <div className="commerce-board-label"><span><i /> {retailer ? "Parts storefront" : "Service center"}</span><span>CUSTOM API INTEGRATION DEMO</span></div>
    <div className="commerce-controls" role="group" aria-label="Example website">
      <button type="button" aria-pressed={retailer} onClick={() => setScenario("retailer")}>Retailer</button>
      <button type="button" aria-pressed={!retailer} onClick={() => setScenario("embeddedService")}>Service shop</button>
    </div>
    <div className="unified-embedded-site">
      <AgentConversation scene={scenario} embedded>
      <div className="embedded-agent-store">
        <h3>{retailer ? "Shop parts by vehicle" : "Plan your next service"}</h3>
        <CategoryLineIcon slug={retailer ? "brakes" : "maintenance-service"} />
        <span>{car.label}</span>
        <ul className="pilot-list" aria-label="Example website results">
          {retailer ? <>
            <li data-evidence-active={hasEvent("components")}><strong>Front brake pads</strong><span>{hasEvent("components") ? "4 required · sample match" : "Checking the installed brake package"}</span></li>
            <li data-evidence-active={hasEvent("components")}><strong>Front brake rotors</strong><span>{hasEvent("components") ? "2 required · sample match" : "Confirm the application"}</span></li>
            <li data-evidence-active={hasEvent("components")}><strong>Brake cleaner</strong><span>{hasEvent("components") ? "1 required · sample consumable" : "Check the job requirements"}</span></li>
          </> : <>
            <li data-evidence-active={hasEvent("recommendation")}><strong>Scheduled maintenance</strong><span>{hasEvent("recommendation") ? "Air filter at 35,000 mi · sample schedule" : "Checking service history"}</span></li>
            <li><strong>Appointment review</strong><span>Shop confirms availability</span></li>
          </>}
        </ul>
        {ready && <div className="embedded-agent-update" role="status">
          <strong>{retailer ? `Sample basket prepared · ${sampleSubtotal}` : "Appointment review prepared · not booked"}</strong>
          <a className="home-button home-secondary" href={retailer ? "#verification" : "#capabilities"} data-cta="embedded_agent_result">{retailer ? "Review the parts basket" : "Review service needs"}</a>
        </div>}
      </div>
      </AgentConversation>
    </div>
  </div>;
}
