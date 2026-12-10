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
  const [configurationChanged, setConfigurationChanged] = useState(false);
  const parts = useAgentScene("parts");
  const booking = useAgentScene("booking");
  const supported = configuration === "factory";
  return <ReplayContext.Provider value={{
    configuration,
    changeConfiguration(next) {
      if (next === configuration) return;
      setConfiguration(next);
      setManual({ cart: false, quote: false, shop: false });
      setConfigurationChanged(true);
    },
    cart: supported && (manual.cart || (!configurationChanged && (parts.hasEvent("cart") || booking.hasEvent("cart")))),
    quote: supported && (manual.quote || (!configurationChanged && parts.hasEvent("quote"))),
    shopDraft: supported && (manual.shop || (!configurationChanged && booking.hasEvent("draft"))),
    addCart: () => setManual(current => ({ ...current, cart: true })),
    prepareQuote: () => setManual(current => ({ ...current, cart: true, quote: true })),
    prepareShop: () => setManual(current => ({ ...current, shop: true })),
  }}>{children}</ReplayContext.Provider>;
}

export function VehiclePassportReplay() {
  return <div className="product-replay">
    <div className="agent-vehicle-passport">
      <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Red Ferrari 458 Italia" width={360} height={240} sizes="(max-width: 650px) 90vw, 260px" />
      <PassportCard view={{ title: "Vehicle Passport", status: "Sample record", logoUrl: null, source: null, fields: [
      { label: "Vehicle", value: car.label }, { label: "Sample VIN", value: fitmentFixture.vehicle.vinLabel },
      { label: "Odometer", value: miles(car.mileage) }, { label: "Factory record", value: "Carbon-ceramic front brakes" },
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
    {showBuild ? <BuildSheetPanel rows={[{ id: "factory-brakes", categoryLabel: "Brakes", partLabel: "Factory carbon-ceramic package", detailLabel: "Verified in sample inspection · no conversion recorded", source: "MANUAL" }]} performance={{ stockHorsepowerLabel: "Unavailable", stockTorqueLabel: "Unavailable", currentHorsepowerLabel: "Unavailable", currentTorqueLabel: "Unavailable", horsepowerGainLabel: null, torqueGainLabel: null }} /> : <ConfigurationExplorer initialRevision={configuration === "conversion" ? 1 : 0} onRevisionChange={revision => changeConfiguration(revision === 0 ? "factory" : revision === 1 ? "conversion" : "unknown")} />}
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
      <MaintenancePanel {...due} serviceName={maintenanceRule.serviceName} description="Sample maintenance schedule · 5,000-mile interval" health={getMaintenanceHealth(car.mileage, [maintenanceRule], sampleHistory)} />}
  </div>;
}

export function MaintenanceServiceActions() {
  return <div className="product-replay-bar">
    <div><strong>Engine air filter service</strong><small>Sample interval · shop review required</small></div>
    <div className="agent-next-actions">
      <a className="home-button home-secondary" href="#service-integration" data-cta="maintenance_booking_replay">Review an air filter appointment</a>
      <a className="home-button home-secondary" href="#repair" data-cta="maintenance_repair_replay">View the brake repair</a>
    </div>
  </div>;
}

export function RepairReplay() {
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Technician-confirmed job · {car.model}</span><span>SAMPLE REPAIR</span></div>
    <h3 className="agent-repair-title"><CategoryLineIcon slug="brakes" /> Front pads and rotors</h3>
    <ul className="pilot-list" aria-label="Repair requirements">
      {sampleSolution.requirements.map(item => <li key={item.component}>
        <strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
        <span>{item.relationship === "OPTIONAL" ? "Confirm hardware with the shop" : "Included in the sample job"}</span>
      </li>)}
    </ul>
    <p className="commerce-note">Confirm the installed brake package, companion hardware and shop capability before ordering.</p>
  </div>;
}

export function PartsAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "parts" : "fitmentHold"} visuals={{ parts: <PartsReplay />, cart: <CartReplay />, shops: <ShopMatches /> }} />;
}

export function BookingAgentScene() {
  const { configuration } = useContext(ReplayContext);
  return <AgentProductScene scene={configuration === "factory" ? "booking" : "bookingHold"} visuals={{ parts: <PartsReplay />, shops: <ShopMatches />, quote: <BookingQuote />, booking: <BookingReview /> }} />;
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

export function PartsReplay({ continueToCart = false }: { continueToCart?: boolean } = {}) {
  const { configuration, changeConfiguration } = useContext(ReplayContext);
  const supported = configuration === "factory";
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Parts catalog · {car.model}</span><span>SANDBOX DATA</span></div>
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {([["factory", "Factory brakes"], ["unknown", "Configuration unknown"], ["conversion", "Steel conversion"]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={configuration === value} onClick={() => changeConfiguration(value)}>{label}</button>)}
    </div>
    <ul className="pilot-list product-replay-parts" aria-label="Job parts">
      {sampleSolution.requirements.map(item => {
        const candidate = item.candidates.find(part => part.reference === item.selected);
        return <li key={item.component}>
          <CategoryLineIcon slug="brakes" />
          <div><strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
            <small>{supported && candidate ? candidate.reference : "Application to confirm"}</small></div>
          <span>{item.relationship === "OPTIONAL" ? "Optional · confirm if required" : supported && candidate ? "Sample fitment supported" : "Needs evidence"}
            {supported && candidate?.commerce.packagePriceMinor != null && <small>{formatMoney(candidate.commerce.packagePriceMinor)} / sample pack{candidate.commerce.packagesAvailable !== null && ` · ${candidate.commerce.packagesAvailable} in sample stock`}</small>}
          </span>
        </li>;
      })}
    </ul>
    <p className="commerce-note" aria-live="polite">{supported ? "Factory equipment record and sample catalog agree. Supplier offers and pricing need confirmation." : configuration === "unknown" ? "Which brake package is installed?" : "Supplier application required for the conversion."}</p>
    <div className="home-actions">
      {continueToCart && <a className="home-button home-secondary" href="#verification" data-cta="repair_view_parts">Open parts and cart</a>}
      <a className="home-button home-secondary" href="https://supercardash.com/parts?make=ferrari&model=458-italia" data-cta="demo_public_catalog">Browse live offers</a>
    </div>
  </div>;
}

function CartReplay() {
  const { cart, quote, addCart, prepareQuote } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <h3>Brake service basket</h3>
    {cart && <SampleCartLines />}
    <div className="product-replay-bar" role="status">
      <div><strong>{cart ? sampleSubtotal : "Basket needs confirmation"}</strong><small>{quote ? "Draft parts quote · final pricing pending" : "Parts subtotal · labor and tax excluded"}</small></div>
    </div>
    <div className="agent-next-actions">
      {!cart && <button type="button" className="home-button home-primary" onClick={addCart}>Confirm sample basket</button>}
      {cart && !quote && <button type="button" className="home-button home-secondary" onClick={prepareQuote}>Prepare sample quote</button>}
      {cart && <a className="home-button home-secondary" href="#ecosystem" data-cta="cart_find_shop">Find a service shop</a>}
    </div>
  </div>;
}

function ShopMatches() {
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Brake specialist</span><span>SAMPLE SHOP</span></div>
    <dl className="agent-review-facts">
      <div><dt>Location</dt><dd>New York demo location</dd></div>
      <div><dt>Capability</dt><dd>Front axle brake-kit service</dd></div>
      <div><dt>Availability</dt><dd>Shop confirmation required</dd></div>
    </dl>
    <p className="commerce-note">Distance and live appointment times are unavailable in this sample.</p>
  </div>;
}

function BookingQuote() {
  const { cart, addCart } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Estimate · {car.model}</span><span>DRAFT</span></div>
    <p>Front axle pads and rotors</p>
    {cart && <SampleCartLines />}
    <dl className="agent-review-facts">
      <div><dt>Parts subtotal</dt><dd>{cart ? sampleSubtotal : "Basket needs confirmation"}</dd></div>
      <div><dt>Labor and taxes</dt><dd>Pending shop review</dd></div>
      <div><dt>Final total</dt><dd>Pending</dd></div>
    </dl>
    {!cart && <button type="button" className="home-button home-secondary" onClick={addCart}>Confirm sample basket</button>}
  </div>;
}

function BookingReview() {
  const { cart, shopDraft, prepareShop } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Shop review · {car.model}</span><span>REVIEW ONLY</span></div>
    <p className="commerce-note" role="status">{shopDraft ? "Draft prepared for shop review. No request sent." : "Confirm the sample basket before preparing a draft."}</p>
    {!shopDraft && <button className="home-button home-secondary" type="button" disabled={!cart} onClick={prepareShop}>Prepare shop review</button>}
    <a className="home-button home-secondary" href="#brain" data-cta="booking_past_records">View past service records</a>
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

const clientScenes = {
  retailer: "Retailer",
  embeddedService: "Service shop",
  embeddedDealer: "Dealership",
  embeddedPlatform: "Automotive platform",
} as const;

export type ClientScene = keyof typeof clientScenes;

export function EmbeddedAgentReplay({ scenario, setScenario }: { scenario: ClientScene; setScenario: (scene: ClientScene) => void }) {
  const { configuration } = useContext(ReplayContext);
  const scene = configuration !== "factory" && (scenario === "retailer" || scenario === "embeddedPlatform") ? "fitmentHold" : scenario;
  const visuals = {
    parts: <PartsReplay />,
    clientParts: <div className="embedded-agent-store"><PartsReplay /></div>,
    clientCart: <div className="embedded-agent-update" role="status">
      <strong>Sample basket prepared · {sampleSubtotal}</strong>
      <SampleCartLines />
      <a className="home-button home-secondary" href="#verification" data-cta="embedded_agent_result">Review the parts basket</a>
    </div>,
    clientService: <MaintenanceReplay />,
    clientDraft: <div className="embedded-agent-update" role="status">
      <strong>Appointment review prepared · not booked</strong>
      <span>Engine air filter service · {car.label} · time requires shop confirmation</span>
      <a className="home-button home-secondary" href="#capabilities" data-cta="embedded_agent_result">Review service needs</a>
    </div>,
    clientVehicle: <VehiclePassportReplay />,
    clientResult: <div className="embedded-agent-store">
      <dl className="agent-review-facts">
        <div><dt>Vehicle</dt><dd>{car.label}</dd></div>
        <div><dt>Recorded application</dt><dd>Factory carbon-ceramic front brakes</dd></div>
        <div><dt>Next action</dt><dd>Review the sample catalog for this configuration</dd></div>
      </dl>
      <a href="/developers/docs#fitment" className="home-button home-secondary" data-cta="embedded_api_contract">See the fitment API</a>
    </div>,
  };
  return <div className="embedded-agent-replay" data-agent-scene={scene}>
    <div className="commerce-board-label"><span><i /> {clientScenes[scenario]}</span><span>CUSTOM API EXAMPLE</span></div>
    <div className="commerce-controls" role="group" aria-label="Example website">
      {(Object.keys(clientScenes) as ClientScene[]).map(scene =>
        <button key={scene} type="button" aria-pressed={scene === scenario} onClick={() => setScenario(scene)}>{clientScenes[scene]}</button>
      )}
    </div>
    <AgentConversation key={scene} scene={scene} embedded visuals={visuals} />
  </div>;
}
