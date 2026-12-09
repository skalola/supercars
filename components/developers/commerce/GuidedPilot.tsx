"use client";

import { useRef, useState } from "react";
import { VehicleDrawing } from "./VehicleDiagrams";
import {
  buildPilotCase, commerceSteps, miles, pilotRequirementLabel, pilotVehicles,
  type PilotObjective,
} from "./pilot-workflow";

const workflowSteps = [
  { id: "identity", short: "Identity", title: "Vehicle identity", subtitle: "Resolve the original vehicle record before checking installed equipment." },
  ...commerceSteps.map((entry, index) => ({
    ...entry,
    short: ["Configuration", "Job", "Fitment", "Basket", "Draft quote", "Review"][index],
    title: ["Actual configuration", "Confirmed job", "Compatible parts", "Complete basket", "Draft quote", "Reviewed configuration update"][index],
  })),
];

export function GuidedPilot() {
  const [vehicleIndex, setVehicle] = useState(0);
  const [objective, setObjective] = useState<PilotObjective>("repair");
  const [step, setStep] = useState(0);
  const [workOrder, setWorkOrder] = useState(false);
  const [retrofit, setRetrofit] = useState(false);
  const [handoff, setHandoff] = useState<"quote" | "booking" | "stock" | null>(null);
  const [reviewed, setReviewed] = useState(false);
  const pendingFocus = useRef(false);
  const vehicle = pilotVehicles[vehicleIndex];
  const info = workflowSteps[step];
  const phase = step - 1;
  const { solution, timing, availability } = buildPilotCase(vehicle, objective, workOrder, retrofit);
  const installed = retrofit ? "Sample steel brake conversion" : vehicle.build;
  const repair = objective === "repair";
  const ready = solution.basket?.state === "REVIEWABLE";
  const total = solution.basket?.total;
  const quote = total && solution.nextActions.includes("PREPARE_DRAFT_QUOTE")
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: total.currency }).format(total.amountMinor / 100)
    : null;
  const remaining = timing.mileageRemaining;
  const recordedOutcome = ready && handoff && reviewed;
  const due = remaining === null ? "Record the last service mileage"
    : remaining <= 0 ? `Filter service due · ${miles(-remaining)} past interval`
      : `Filter service due in ${miles(remaining)}`;

  function go(index: number) {
    if (index === step) return;
    pendingFocus.current = true;
    setStep(index);
  }

  function resetProgress() {
    setHandoff(null);
    setReviewed(false);
  }

  function changeVehicle(index: number) {
    setVehicle(index);
    setStep(0);
    setWorkOrder(false);
    setRetrofit(false);
    setObjective("repair");
    resetProgress();
  }

  return (
    <div className="commerce-board guided-pilot">
      <div className="pilot-toolbar">
        <label>Sample vehicle
          <select value={vehicleIndex} onChange={(event) => changeVehicle(Number(event.target.value))}>
            {pilotVehicles.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
          </select>
        </label>
        <div className="pilot-workspace-status"><strong>SupercarDash Intelligence</strong><span>Sandbox · illustrative records</span></div>
      </div>
      <ol className="pilot-rail" aria-label="Pilot steps">
        {workflowSteps.map(({ short }, index) => (
          <li key={short}>
            <button type="button" aria-current={index === step ? "step" : undefined}
              data-cta={`guided_pilot_step_${short.toLowerCase().replaceAll(" ", "_")}`} onClick={() => go(index)}>
              <span aria-hidden="true">{index + 1}</span>{short}
            </button>
          </li>
        ))}
      </ol>

      <div className="pilot-body">
        <div className="pilot-step" key={info.id}>
          <h3 tabIndex={-1} ref={(element) => {
            if (element && pendingFocus.current) {
              pendingFocus.current = false;
              element.focus();
            }
          }}>{info.title}</h3>
          <p>{info.subtitle}</p>

          {phase === -1 && <dl className="pilot-record">
            <div><dt>Vehicle</dt><dd>{vehicle.label}</dd></div>
            <div><dt>Identity record</dt><dd>{vehicle.vehicleId}</dd></div>
            <div><dt>Evidence boundary</dt><dd>Factory identity does not confirm the parts installed today.</dd></div>
          </dl>}
          {phase === 0 && <>
            {!vehicle.requiresWorkOrder && <div className="commerce-controls" role="group" aria-label="Installed configuration">
              <button type="button" aria-pressed={!retrofit} onClick={() => { setRetrofit(false); resetProgress(); }}>Factory · R01</button>
              <button type="button" aria-pressed={retrofit} onClick={() => { setRetrofit(true); resetProgress(); }}>Modified · R02</button>
            </div>}
            <VehicleDrawing selected={1} affected={retrofit || (vehicle.requiresWorkOrder && workOrder) ? ["Brakes", "Wheels"] : undefined} />
            <dl className="pilot-record" aria-live="polite">
              <div><dt>Vehicle record</dt><dd>{vehicle.vehicleId}</dd></div>
              <div><dt>Installed brakes</dt><dd>{availability ? installed : "Configuration needs confirmation"}</dd></div>
              <div><dt>Revision</dt><dd>{retrofit || vehicle.requiresWorkOrder ? "R02 · modified" : "R01 · factory"}</dd></div>
              <div><dt>Evidence</dt><dd>{retrofit ? "Illustrative installer record. Catalog approval is missing for this conversion." : availability ? vehicle.brakeRecord : "Installer work order available"}</dd></div>
            </dl>
            {vehicle.requiresWorkOrder && <button type="button" className="home-button home-secondary" data-cta="guided_pilot_work_order"
              onClick={() => { setWorkOrder(!workOrder); resetProgress(); }}>{workOrder ? "Remove work order" : "Read work order"}</button>}
          </>}

          {phase === 1 && <>
            <div className="commerce-controls" role="group" aria-label="Job objective">
              <button type="button" aria-pressed={repair} data-cta="guided_pilot_repair"
                onClick={() => { setObjective("repair"); resetProgress(); }}>Confirmed brake repair</button>
              <button type="button" aria-pressed={!repair} data-cta="guided_pilot_maintenance"
                onClick={() => { setObjective("maintenance"); resetProgress(); }}>Scheduled maintenance</button>
            </div>
            <div className="pilot-result" aria-live="polite">
              <strong>{repair ? "Replace front pads and rotors" : due}</strong>
              <span>{repair ? "The technician’s work order confirms the front-axle repair." : `Odometer ${miles(vehicle.mileage)} · Last service ${miles(vehicle.lastService)} · Sample interval ${miles(vehicle.interval)}`}</span>
            </div>
          </>}

          {phase === 2 && <>
            <div className="pilot-result" aria-live="polite">
              <strong>{solution.requirements.some((item) => item.selected) ? "Catalog supports the selected parts" : retrofit && repair ? "No verified parts for this conversion" : "Which brake package is installed?"}</strong>
              <span>{repair && !availability ? "The factory vehicle identity alone leaves fitment open." : retrofit && repair ? "The installed assembly differs from the factory catalog application." : "Review candidate applications against the selected vehicle and job evidence."}</span>
            </div>
            {repair && vehicle.requiresWorkOrder && <button type="button" className="home-button home-secondary" data-cta="guided_pilot_fitment_evidence"
              onClick={() => { setWorkOrder(!workOrder); resetProgress(); }}>{workOrder ? "Remove installer evidence" : "Use the installer work order"}</button>}
            <div className="pilot-candidates" role="region" aria-label="Sample part candidates">
              {solution.requirements.filter(({ relationship }) => relationship !== "OPTIONAL").map(item => (
                <section key={item.component}>
                  <h4>{pilotRequirementLabel(item.component)}{item.requiredUnits ? ` · ${item.requiredUnits} required` : ""}</h4>
                  {item.candidates.length ? <ul className="pilot-list">{item.candidates.map(candidate => (
                    <li key={candidate.reference}>
                      <strong>{candidate.reference} {candidate.reference === item.selected ? "· Selected" : ""}</strong>
                      <span>{candidate.fitment.status.toLowerCase()} · {vehicle.model} sample catalog<br />{candidate.fitment.conditions[0] ? `Requires ${candidate.fitment.conditions[0]}` : candidate.fitment.evidence[0] ?? "No matching application on record"}</span>
                    </li>
                  ))}</ul> : <p>Awaiting an applicable part record</p>}
                </section>
              ))}
            </div>
          </>}

          {phase === 3 && <ul className="pilot-list">
            {solution.requirements.map((item) => {
              const inventory = solution.basket?.lines.find((line) => line.component === item.component);
              const status = item.relationship === "OPTIONAL" ? "Review optional hardware"
                : inventory ? `${inventory.packagesNeeded} ${inventory.packagesNeeded === 1 ? "pack" : "packs"} in sample stock`
                  : item.selected ? "Stock confirmation needed" : "Fitment evidence needed";
              return <li key={item.component}><strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong><span>{status}</span></li>;
            })}
          </ul>}

          {phase === 4 && <>
            <div className="pilot-result">
              <strong>{ready ? "Sample basket ready for review" : "Handoff needs review"}</strong>
              <span>{ready ? "Check recorded stock, then prepare a draft quote or service handoff."
                : repair && !availability ? "Confirm the installed brake package before sourcing this basket."
                  : retrofit && repair ? "Supplier evidence is required for the conversion parts." : "At least one required line needs stock confirmation."}</span>
            </div>
            {ready ? <div className="commerce-controls" role="group" aria-label="Sample handoff">
              {quote && <button type="button" aria-pressed={handoff === "quote"} data-cta="guided_pilot_quote" onClick={() => { setHandoff("quote"); setReviewed(false); }}>Prepare draft quote</button>}
              <button type="button" aria-pressed={handoff === "booking"} data-cta="guided_pilot_booking" onClick={() => { setHandoff("booking"); setReviewed(false); }}>Prepare service handoff</button>
            </div> : repair && availability && !retrofit && <div className="commerce-controls">
              <button type="button" aria-pressed={handoff === "stock"} data-cta="guided_pilot_stock" onClick={() => setHandoff("stock")}>Prepare stock request</button>
            </div>}
            {handoff && <div className="pilot-handoff" role="status">
              <strong>{handoff === "quote" ? "Draft quote ready for approval" : handoff === "booking" ? "Service handoff ready for scheduling review" : "Stock request ready for review"}</strong>
              <span>{handoff === "quote" ? `${quote} sample parts subtotal · approval required`
                : handoff === "booking" ? `${vehicle.label} · ${repair ? "front brake replacement" : "filter service"} · appointment pending`
                  : "Front brake pads · supplier availability pending"}</span>
            </div>}
          </>}

          {phase === 5 && <>
            <div className="pilot-result" aria-live="polite">
              <strong>{recordedOutcome ? "Verified sample outcome" : "Awaiting a completion record"}</strong>
              <span>{recordedOutcome ? `${vehicle.label} · ${repair ? "front brake replacement" : "filter service"} · technician sign-off recorded in the sample.`
                : "A draft quote or service handoff alone does not establish that work happened."}</span>
            </div>
            {ready && handoff && !reviewed && <button type="button" className="home-button home-secondary" data-cta="guided_pilot_completion" onClick={() => setReviewed(true)}>Review sample completion record</button>}
            {recordedOutcome && <ol className="commerce-mini-flow" aria-label="Reuse conditions">
              <li>Completion evidence reviewed</li><li>Reviewed configuration revision recorded in sample</li><li>Reuse when configuration matches</li>
            </ol>}
          </>}
        </div>

        <aside className="pilot-trace" aria-label="Evidence carried forward">
          <span className="home-overline">Evidence carried forward</span>
          <ol>
            <li><span>Vehicle</span><strong>{vehicle.label}</strong></li>
            <li><span>Configuration</span><strong>{availability ? installed : "Installer evidence needed"}</strong></li>
            <li><span>Objective</span><strong>{repair ? "Confirmed front brake repair" : "Scheduled filter service"}</strong></li>
            <li data-active={phase >= 2}><span>Fitment</span><strong>{phase < 2 ? "Application check pending" : repair && !availability ? "Needs brake package" : retrofit && repair ? "Conversion application needed" : "Matched sample records"}</strong></li>
            <li><span>Quote readiness</span><strong>{quote ? "Parts subtotal available after review" : ready ? "Ready for handoff review" : "Evidence or stock review required"}</strong></li>
            <li data-active={phase >= 4}><span>Handoff</span><strong>{handoff === "quote" ? "Draft quote" : handoff === "booking" ? "Service scheduling" : handoff === "stock" ? "Stock confirmation" : "Pending review"}</strong></li>
          </ol>
        </aside>
      </div>

      <div className="pilot-footer">
        <span>{step + 1} of {workflowSteps.length}</span>
        <div className="home-actions">
          <button type="button" className="home-button home-secondary" disabled={step === 0} onClick={() => go(step - 1)}>Back</button>
          {step < workflowSteps.length - 1
            ? <button type="button" className="home-button home-primary" data-cta="guided_pilot_next" onClick={() => go(step + 1)}>Next · {workflowSteps[step + 1].short}</button>
            : <button type="button" className="home-button home-primary" data-cta="guided_pilot_restart" onClick={() => { changeVehicle(vehicleIndex); pendingFocus.current = true; }}>Restart pilot</button>}
        </div>
      </div>
    </div>
  );
}
