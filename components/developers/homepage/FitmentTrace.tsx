"use client";

import { useEffect, useState } from "react";
import { evaluateSolutionFitment } from "@/modules/demand-recovery/domain/parts-fitment";
import { fitmentFixture as fixture } from "@/app/developers/homepage-config";

const steps = ["VIN lookup", "Service record check", "Catalog match", "Confidence result"];
const catalog = [{
  kind: "APPLICATION" as const,
  productReference: fixture.partNumber,
  make: fixture.vehicle.make,
  model: fixture.vehicle.model,
  yearStart: fixture.vehicle.year,
  yearEnd: fixture.vehicle.year,
  requiredConfiguration: fixture.compatiblePackage,
  evidenceReference: fixture.catalogReference,
}];

export function FitmentTrace() {
  const [configuration, setConfiguration] = useState<string>();
  const [step, setStep] = useState(3);
  const [running, setRunning] = useState(false);
  const [cart, setCart] = useState(false);
  const confirmed = evaluateSolutionFitment(catalog, fixture.vehicle, configuration).status === "SUPPORTED";

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (step === steps.length - 1) setRunning(false);
      else setStep(step + 1);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 360);
    return () => window.clearTimeout(timer);
  }, [step, running]);

  function run(value?: string) {
    setConfiguration(value);
    setCart(false);
    setStep(0);
    setRunning(true);
  }

  const trace = [
    `${fixture.vehicle.year} ${fixture.vehicle.make} ${fixture.vehicle.model}`,
    configuration ? `${fixture.workOrder} records ${configuration.toLowerCase()} brakes.` : "VIN resolves the vehicle. Brake package is missing.",
    configuration ? `${fixture.partNumber} requires ${fixture.compatiblePackage.toLowerCase()} brakes.` : "Catalog eligibility depends on the brake package.",
    confirmed ? "Work order and catalog agree." : configuration ? "The candidate’s application excludes this configuration." : "Which brake package does the work order show?",
  ];

  return (
    <div className="home-trace">
      <div className="home-evidence">
        <article className="home-panel">
          <span className="home-overline">01 / Work order</span>
          <h3>{fixture.workOrder}</h3>
          <dl>
            <div><dt>VIN</dt><dd className="home-mono">{fixture.vehicle.vinLabel}</dd></div>
            <div><dt>Requested part</dt><dd>{fixture.component}</dd></div>
            <div><dt>Brake package</dt><dd className="home-highlight">{configuration || "Unspecified"}</dd></div>
          </dl>
          <button className="home-button home-secondary" type="button" data-cta="fitment_replay" onClick={() => run()} disabled={running}>Replay VIN lookup</button>
        </article>
        <article className="home-panel">
          <span className="home-overline">02 / Catalog application</span>
          <h3 className="home-mono">{fixture.partNumber}</h3>
          <dl>
            <div><dt>Application</dt><dd>{fixture.vehicle.year} {fixture.vehicle.make} {fixture.vehicle.model}</dd></div>
            <div><dt>Component</dt><dd>{fixture.component}</dd></div>
            <div><dt>Requires</dt><dd className="home-highlight">{fixture.compatiblePackage}</dd></div>
          </dl>
        </article>
      </div>
      <div className="home-panel home-trace-panel">
        <h3>Evidence trace</h3>
        <ol className="home-trace-steps">
          {steps.map((label, index) => (
            <li key={label} data-active={step >= index}>
              <span className="home-step-dot" aria-hidden="true">{index + 1}</span>
              <div><strong>{label}</strong><p>{step >= index ? trace[index] : "Waiting for evidence"}</p></div>
            </li>
          ))}
        </ol>
        <div className="home-trace-result" aria-live="polite" aria-atomic="true">
          {running ? <strong>Checking evidence…</strong> : (
            <>
              <strong className={confirmed ? "home-positive" : "home-highlight"}>
                {confirmed ? "Fitment confirmed" : configuration ? "Match ruled out" : "Clarification required"}
              </strong>
              {confirmed && <span>{cart ? `Draft cart contains ${fixture.partNumber} × 1.` : "Ready to add to a draft cart."}</span>}
              {!confirmed && !configuration && <span>Which brake package does the work order show?</span>}
            </>
          )}
        </div>
        <div className="home-actions" aria-label="Work order evidence">
          <button className="home-button home-secondary" type="button" data-cta="fitment_carbon" disabled={running} aria-pressed={configuration === fixture.compatiblePackage} onClick={() => run(fixture.compatiblePackage)}>{fixture.compatiblePackage}</button>
          <button className="home-button home-secondary" type="button" data-cta="fitment_steel" disabled={running} aria-pressed={configuration === fixture.alternatePackage} onClick={() => run(fixture.alternatePackage)}>{fixture.alternatePackage}</button>
          {!running && confirmed && <button type="button" className="home-button home-primary" data-cta="fitment_draft_cart" disabled={cart} onClick={() => setCart(true)}>Add to draft cart</button>}
        </div>
      </div>
    </div>
  );
}
