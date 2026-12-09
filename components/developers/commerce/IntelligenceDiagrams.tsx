"use client";

import { useState } from "react";
import { evaluateMaintenanceTiming } from "@/modules/intelligence-orchestration/domain/maintenance-timing";

const fitmentChecks = ["Installed configuration", "Dimensions", "Mounting interface", "Functional constraints", "Application evidence"];
const fitmentOutcomes = [
  { name: "Verified direct fit", detail: "Interfaces, clearance and authoritative application evidence agree.", tone: "positive" },
  { name: "Conditional fit", detail: "The application is listed with conditions. Confirm the required hardware.", tone: "review" },
  { name: "Potential candidate", detail: "The published dimensions look plausible. An approved application is still needed.", tone: "review" },
  { name: "Incompatible", detail: "The measured brake envelope interferes with the wheel barrel.", tone: "review" },
  { name: "Insufficient information", detail: "The installed brake package or a required measurement is missing.", tone: "review" },
] as const;

export function MaintenanceDiagram() {
  const [record, setRecord] = useState(true);
  const today = new Date("2026-12-01T00:00Z");
  const timing = evaluateMaintenanceTiming({ serviceName: "Engine oil", intervalMiles: 5000, intervalMonths: null }, {
    mileage: 34900, now: today, serviceRecords: record ? [{ description: "[Engine oil] Service", mileage: 30400 }] : [],
  });
  return <div className="commerce-capability">
    <div className="commerce-capability-head"><span className="home-overline">Maintenance intelligence</span><h3>Know what the vehicle needs next.</h3></div>
    <div className="commerce-capability-body">
      <div className="commerce-controls" role="group" aria-label="Maintenance history">
        <button type="button" aria-pressed={record} onClick={() => setRecord(true)}>Service recorded</button>
        <button type="button" aria-pressed={!record} onClick={() => setRecord(false)}>History missing</button>
      </div>
      <figure className="commerce-mileage">
        <svg viewBox="0 0 360 60" role="img" aria-label={record ? "The vehicle is 500 miles from the next illustrative service" : "The last service mileage is unknown"}>
          <path d="M20 34H340M20 28v12m265-12v12m55-12v12" />
          {record && <path className="commerce-mileage-active" d="M20 34H285" />}
          <circle cx="285" cy="34" r="6" />
          <text x="20" y="16">{record ? "30,400" : "UNKNOWN"}</text><text x="258" y="16">34,900</text>
          <text x="340" y="57" textAnchor="end">{record ? "35,400 MI" : "DUE POINT UNKNOWN"}</text>
        </svg>
        <figcaption>Installed engine · mileage · last service</figcaption>
      </figure>
      <div className="commerce-result" aria-live="polite"><strong>{timing.status === "DUE_SOON" ? "Oil service due in 500 mi" : "Last service mileage needed"}</strong><span>Sample interval · {timing.interval} · oil and applicable filter</span></div>
    </div>
  </div>;
}

const brakeJob = [
  { label: "Components", value: "1 front axle pad set · 2 rotors" },
  { label: "Hardware", value: "Confirm clips, wear sensors and fastener requirements" },
  { label: "Consumables", value: "Use the approved cleaning and lubrication products" },
  { label: "Service", value: "Check procedures, torque specifications and final inspection" },
];

export function RepairDiagram() {
  const [selected, select] = useState(0);
  return <div className="commerce-capability">
    <div className="commerce-capability-head"><span className="home-overline">Repair-job intelligence · sample</span><h3>Turn a repair into a complete job.</h3></div>
    <div className="commerce-capability-body">
      <div className="commerce-job-graph">
        <strong>Front brake replacement</strong>
        <div className="commerce-controls" role="group" aria-label="Repair requirements">
          {brakeJob.map(({ label }, index) => <button type="button" key={label} aria-pressed={index === selected} onClick={() => select(index)}>{label}</button>)}
        </div>
      </div>
      <div className="commerce-result" aria-live="polite"><strong>{brakeJob[selected].value}</strong><span>Starts with a technician-approved repair objective.</span></div>
    </div>
  </div>;
}

export function FitmentDiagram() {
  const [selected, select] = useState(0);
  const active = fitmentOutcomes[selected];
  const reviewIndex = [null, 2, 4, 3, 0][selected];
  return <div className="commerce-capability">
    <div className="commerce-capability-head"><span className="home-overline">Parts fitment intelligence</span><h3>Find what actually fits.</h3></div>
    <div className="commerce-capability-body">
      <ol className="commerce-mini-flow commerce-fitment-checks" aria-label="Fitment checks">
        {fitmentChecks.map((check, index) => <li key={check} data-review={reviewIndex === index}>{reviewIndex === index ? "Review · " : ""}{check}</li>)}
      </ol>
      <div className="commerce-fitment-control" role="group" aria-label="Illustrative fitment outcomes">
        {fitmentOutcomes.map(({ name }, index) => <button type="button" key={name} aria-pressed={index === selected} onClick={() => select(index)}>{name}</button>)}
      </div>
      <div className="commerce-result" data-tone={active.tone} aria-live="polite"><strong>{active.name}</strong><span>{active.detail}</span></div>
    </div>
  </div>;
}

export const verificationSteps = [
  { label: "Candidate", title: "Wheel candidate", description: "Identify the candidate’s rim and mounting specifications." },
  { label: "Configuration", title: "Installed assembly", description: "Confirm the hub and the brake package documented on the vehicle." },
  { label: "Physical constraints", title: "Measure the interfaces", description: "Check bolt circle, hub bore and caliper clearance with the documented dimensions." },
  { label: "Evidence", title: "Verify applicability", description: "Check the specification revision and its stated application against the installed assembly." },
  { label: "Result", title: "Confirm or ask", description: "Return the supported result or request a missing measurement. Safety-critical installation still requires technician approval." },
] as const;

export function VerificationDiagram() {
  const [step, change] = useState(0);
  const [clearance, setClearance] = useState(true);
  const barrelRadius = 203;
  const caliperRadius = 198;
  const clearanceMm = barrelRadius - caliperRadius;
  const documentedMinimum = 3;
  return <div className="commerce-board commerce-verification">
    <div className="commerce-board-label"><span><i /> Wheel and brake envelope</span><span>ILLUSTRATIVE · NOT TO SCALE</span></div>
    <div className="commerce-diagram-split">
      <figure className="commerce-mechanical">
        <svg viewBox="0 0 460 260" role="img" aria-label={clearance ? "Wheel cross section with available caliper clearance" : "Wheel cross section with an unresolved clearance dimension"}>
          <path className="commerce-datum" d="M22 131h415M197 21v215m-99-18h222m-222-6v12m222-12v12" />
          <g className="commerce-car">
            <circle cx="197" cy="131" r="99"/><circle cx="197" cy="131" r="86"/><circle cx="197" cy="131" r="65"/>
            <circle cx="197" cy="131" r="36"/><circle cx="197" cy="131" r="17"/>
            <path d="M197 42l10 54m71 14-53 19m26 76-42-48m-67 49 42-50m-68-47 52 19" />
            <circle cx="197" cy="103" r="3"/><circle cx="224" cy="124" r="3"/><circle cx="214" cy="153" r="3"/><circle cx="181" cy="153" r="3"/><circle cx="170" cy="124" r="3"/>
          </g>
          <path className="commerce-mechanical-caliper" d="M244 76q35 13 44 50l-21 6q-6-24-27-35z" />
          {step >= 2 && <g className="commerce-mechanical-annotation"><path d="M282 103l37-32h84M266 128l53 28h84"/><text x="322" y="65">BARREL</text><text x="322" y="151">CALIPER</text><text x="322" y="177">{clearance ? "MEASURED" : "CHECK NEEDED"}</text></g>}
        </svg>
        <figcaption>Wheel barrel · hub interface · caliper envelope</figcaption>
      </figure>
      <div className="commerce-inspector" aria-live="polite">
        <span className="home-overline">Evidence check {step + 1} / 5</span>
        <h3>{verificationSteps[step].title}</h3><p>{verificationSteps[step].description}</p>
        <div className="commerce-controls"><button type="button" aria-pressed={clearance} onClick={() => { setClearance(!clearance); change(4); }}>{clearance ? "Remove clearance measurement" : "Restore clearance measurement"}</button></div>
        {step >= 2 && clearance && <p className="commerce-clearance">{barrelRadius} mm − {caliperRadius} mm = {clearanceMm} mm · sample minimum {documentedMinimum} mm</p>}
        {step === 4 && <div className="commerce-result" data-tone={clearance ? "positive" : "review"}><strong>{clearance ? "Fit supported by sample evidence" : "Clarification required"}</strong><span>{clearance ? "Review before installation." : "Measure caliper-to-barrel clearance."}</span></div>}
      </div>
    </div>
    <ol className="commerce-graph" aria-label="Verification stages">
      {verificationSteps.map(({ label }, index) => <li key={label}><button type="button" aria-pressed={step === index} onClick={() => change(index)}><span>0{index + 1}</span><strong>{label}</strong></button></li>)}
    </ol>
  </div>;
}
