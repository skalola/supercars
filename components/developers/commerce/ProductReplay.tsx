"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { BuildSheetPanel } from "@/components/vehicle-workspace/BuildSheetPanel";
import { MaintenancePanel } from "@/components/vehicle-workspace/MaintenancePanel";
import { PassportCard } from "@/components/vehicle-workspace/PassportCard";
import { ServiceRecordsPanel } from "@/components/vehicle-workspace/ServiceRecordsPanel";
import { CategoryLineIcon } from "@/components/parts/storefront/CategoryLineIcon";
import { getMaintenanceHealth, getMaintenanceSummary } from "@/modules/maintenance/domain/maintenance-health";
import { projectServiceRecordRows, type ServiceRecordSource } from "@/modules/service-intelligence/presentation/service-records";
import { buildPilotCase, miles, pilotRequirementLabel, pilotVehicles } from "./pilot-workflow";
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

type ReplayState = { stage: number; setStage: (stage: number) => void };
const ReplayContext = createContext<ReplayState>({ stage: 0, setStage: () => {} });

export function ProductReplay({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState(0);
  return <ReplayContext.Provider value={{ stage, setStage }}>{children}</ReplayContext.Provider>;
}

export function VehicleReplay() {
  const [showBuild, setShowBuild] = useState(false);
  return <div className="product-replay">
    <PassportCard view={{ title: "Vehicle Passport", status: "Sample record", logoUrl: null, source: null, fields: [
      { label: "Vehicle", value: car.label }, { label: "Identity", value: "Sample vehicle 458" },
      { label: "Odometer", value: miles(car.mileage) }, { label: "Factory record", value: "Carbon-ceramic front brakes" },
    ] }} />
    <div className="commerce-controls" role="group" aria-label="Vehicle record view">
      <button type="button" aria-pressed={!showBuild} onClick={() => setShowBuild(false)}>Configuration</button>
      <button type="button" aria-pressed={showBuild} onClick={() => setShowBuild(true)}>Recorded modifications</button>
    </div>
    {showBuild ? <BuildSheetPanel rows={[{ id: "factory-brakes", categoryLabel: "Brakes", partLabel: "Factory carbon-ceramic package", detailLabel: "Verified in sample inspection · no conversion recorded", source: "MANUAL" }]} performance={{ stockHorsepowerLabel: "Unavailable", stockTorqueLabel: "Unavailable", currentHorsepowerLabel: "Unavailable", currentTorqueLabel: "Unavailable", horsepowerGainLabel: null, torqueGainLabel: null }} /> : <ConfigurationExplorer />}
    <p className="commerce-note">The VIN describes the factory build. Recorded service and installations establish the current configuration.</p>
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
    <div className="product-replay-bar">
      <div><strong>Front pads and rotors</strong><small>Technician-confirmed sample repair</small></div>
      <a className="home-button home-secondary" href="#ecosystem" data-cta="maintenance_booking_replay">See booking preparation</a>
    </div>
  </div>;
}

export function PartsReplay() {
  const { stage, setStage } = useContext(ReplayContext);
  const [configuration, setConfiguration] = useState<"factory" | "unknown" | "conversion">("factory");
  const supported = configuration === "factory";
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Parts catalog · {car.model}</span><span>SANDBOX DATA</span></div>
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {([["factory", "Factory brakes"], ["unknown", "Configuration unknown"], ["conversion", "Steel conversion"]] as const).map(([value, label]) =>
        <button key={value} type="button" aria-pressed={configuration === value} onClick={() => { setConfiguration(value); setStage(0); }}>{label}</button>)}
    </div>
    <ul className="pilot-list product-replay-parts" aria-label="Job parts">
      {sampleSolution.requirements.map(item => {
        const candidate = item.candidates.find(part => part.reference === item.selected);
        return <li key={item.component}>
          <CategoryLineIcon slug="brakes" />
          <div><strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
            <small>{supported && candidate ? candidate.reference : "Application to confirm"}</small></div>
          <span>{supported && candidate ? "Sample fitment supported" : item.relationship === "OPTIONAL" ? "Check if required" : "Needs evidence"}</span>
        </li>;
      })}
    </ul>
    <p className="commerce-note" aria-live="polite">{supported ? "Factory equipment record and sample catalog agree. Supplier offers and pricing need confirmation." : configuration === "unknown" ? "Which brake package is installed?" : "Supplier application required for the conversion."}</p>
    <div className="home-actions">
      <button type="button" className="home-button home-primary" disabled={!supported || stage > 0} onClick={() => setStage(1)}>{stage ? "Sample cart added" : "Add to sample cart"}</button>
      <button type="button" className="home-button home-secondary" disabled={!supported} onClick={() => setStage(2)}>Prepare sample quote</button>
      <a className="home-button home-secondary" href="https://supercardash.com/parts?make=ferrari&model=458-italia" data-cta="demo_public_catalog">Browse live offers</a>
    </div>
  </div>;
}

export function BookingReplay() {
  const { stage, setStage } = useContext(ReplayContext);
  return <div className="commerce-board product-replay">
    <div className="commerce-board-label"><span><i /> Service appointment · {car.model}</span><span>SANDBOX · LOCAL REPLAY</span></div>
    <div className="product-replay-booking">
      <section>
        <h3>Parts cart</h3>
        {stage > 0 ? <ul className="pilot-list" aria-label="Cart items">{sampleSolution.basket?.lines.map(line => <li key={line.component}>
          <strong>{line.packagesNeeded} × {pilotRequirementLabel(line.component)}</strong>
          <span>{line.linePriceMinor !== null ? formatMoney(line.linePriceMinor) : "Price pending"} · sample stock</span>
        </li>)}</ul> : <p>Add the brake basket to see the sample cart.</p>}
        <p><strong>{formatMoney(stage && sampleTotal ? sampleTotal.amountMinor : 0)}</strong> sample parts subtotal</p>
        <small>Labor, taxes and final total pending shop review.</small>
      </section>
      <section>
        <h3>Shop review</h3>
        <p>Front axle pads and rotors · brake kit capability required.</p>
        <p>Sample service team · New York demo location · availability unconfirmed.</p>
        <button className="home-button home-secondary" type="button" disabled={stage === 0} onClick={() => setStage(2)}>Prepare shop review</button>
        <p className="commerce-note" role="status">{stage === 2 ? "Draft prepared for review in this replay. No request sent." : "Appointment requires shop confirmation."}</p>
      </section>
    </div>
  </div>;
}

export function HistoryReplay() {
  const [reviewed, setReviewed] = useState(false);
  return <div className="product-replay">
    <ServiceRecordsPanel records={projectServiceRecordRows(reviewed ? [completion, ...sampleHistory] : sampleHistory)} />
    <div className="product-replay-bar">
      <div><strong>{reviewed ? "Configuration record updated" : "Factory brake package on record"}</strong>
        <small>{reviewed ? "Later fitment checks can account for the reviewed replacement." : "A draft appointment does not establish completed service."}</small></div>
      <button className="home-button home-secondary" type="button" aria-pressed={reviewed} onClick={() => setReviewed(!reviewed)}>Replay technician sign-off</button>
    </div>
    <p className="commerce-note" aria-live="polite">Sample records only. Access and retention depend on record and workspace permissions.</p>
  </div>;
}

const scenarios = {
  Retailer: {
    prompt: "I need front brakes for my 2014 Ferrari 458 Italia.",
    question: "Which front brake package is on the car? The factory VIN data alone can’t confirm a conversion.",
    reply: "The installer record shows the original carbon-ceramic package.",
    result: "The sample catalog supports four front pads and two rotors for that package. Review the remaining hardware before requesting a quote.",
    href: "#verification",
    cta: "Review the parts basket",
  },
  "Service shop": {
    prompt: "What should I plan next for my Ferrari 458 Italia at 34,900 miles?",
    question: "When was the engine air filter last serviced? I need the service record to check the sample schedule.",
    reply: "It was recorded at 30,400 miles.",
    result: "Using the sample schedule, the next mileage milestone is 35,000 miles. A shop can review the service and prepare an appointment.",
    href: "#capabilities",
    cta: "Review service needs",
  },
};

export function EmbeddedAgentReplay() {
  const [scenario, setScenario] = useState<keyof typeof scenarios>("Retailer");
  const [step, setStep] = useState(0);
  const replay = scenarios[scenario];
  return <div className="commerce-board product-replay embedded-agent-replay">
    <div className="commerce-board-label"><span><i /> {scenario === "Retailer" ? "Parts storefront" : "Service center"}</span><span>API INTEGRATION DEMO</span></div>
    <div className="commerce-controls" role="group" aria-label="Example website">
      {(Object.keys(scenarios) as Array<keyof typeof scenarios>).map(name => <button key={name} type="button" aria-pressed={name === scenario} onClick={() => { setScenario(name); setStep(0); }}>{name}</button>)}
    </div>
    <div className="embedded-agent-layout">
      <div className="embedded-agent-store">
        <h3>{scenario === "Retailer" ? "Shop parts by vehicle" : "Plan your next service"}</h3>
        <CategoryLineIcon slug="brakes" />
        <span>{car.label}</span>
        {step >= 2 && <p className="embedded-agent-update" role="status">{scenario === "Retailer" ? "Basket prepared · four pads and two rotors" : "Service recommendation added · air filter at 35,000 mi"}</p>}
        <ul className="pilot-list" aria-label="Example website inventory">
          {scenario === "Retailer" ? <>
            <li><strong>Front brake pads</strong><span>Application depends on brake package</span></li>
            <li><strong>Front brake rotors</strong><span>Pair required for the sample job</span></li>
          </> : <>
            <li><strong>Scheduled maintenance</strong><span>Estimate from the service record</span></li>
            <li><strong>Appointment review</strong><span>Shop confirms availability</span></li>
          </>}
        </ul>
      </div>
      <div className="embedded-agent-chat">
        <strong>Ask an automotive question</strong>
        <ol aria-label="Example conversation" aria-live="polite">
          <li data-speaker="customer">{replay.prompt}</li>
          {step >= 1 && <li>{replay.question}</li>}
          {step >= 2 && <><li data-speaker="customer">{replay.reply}</li><li>{replay.result}</li></>}
        </ol>
        {step < 2 ? <button className="home-button home-primary" type="button" onClick={() => setStep(step + 1)}>{step === 0 ? "Run example question" : "Use the sample record"}</button> :
          <a className="home-button home-primary" href={replay.href} data-cta="embedded_agent_result">{replay.cta}</a>}
        <small>Powered by SupercarDash · Replayed interaction · Custom API integration</small>
      </div>
    </div>
  </div>;
}
