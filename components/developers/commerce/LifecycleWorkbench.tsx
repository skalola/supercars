"use client";

import { useEffect, useState } from "react";
import { buildPilotCase, miles, pilotRequirementLabel, pilotVehicles } from "./pilot-workflow";

const stages = [
  ["product", "Vehicle"], ["capabilities", "Maintenance"], ["verification", "Parts"],
  ["ecosystem", "Service"], ["brain", "History"],
] as const;

export function JourneyNavigation() {
  const [active, setActive] = useState<string>();
  useEffect(() => {
    const visible = new Set<string>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      });
      setActive(stages.find(([id]) => visible.has(id))?.[0]);
    }, { rootMargin: "-24% 0px -60% 0px" });
    stages.forEach(([id]) => {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);

  return <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
    <ol>{stages.map(([id, label], index) => <li key={id}>
      <a href={`#${id}`} data-cta={`workflow_${id}`} aria-current={active === id ? "location" : undefined}>
        <span aria-hidden="true">0{index + 1}</span>{label}
      </a>
    </li>)}</ol>
  </nav>;
}

const car = pilotVehicles[0];
const { timing } = buildPilotCase(car, "maintenance", true);

export function ServiceDashboard() {
  const [hasRecord, setHasRecord] = useState(true);
  return <div className="commerce-board commerce-primary-visual service-dashboard">
    <div className="commerce-board-label"><span><i /> {car.label} · {miles(car.mileage)}</span><span>SAMPLE WORK ORDER</span></div>
    <div className="service-dashboard-grid">
      <div>
        <h3>Maintenance</h3>
        <button className="home-button home-secondary" type="button" aria-pressed={!hasRecord} onClick={() => setHasRecord(!hasRecord)}>History missing</button>
        <p>{hasRecord ? `Engine air filter · due in ${miles(timing.mileageRemaining ?? 0)}` : "Last service mileage needed"}</p>
        {hasRecord && <small>Last serviced at {miles(car.lastService)}</small>}
      </div>
      <div>
        <h3>Confirmed repair</h3>
        <p>Replace front pads and rotors.</p>
        <small>Technician work order · front axle</small>
      </div>
      <div>
        <h3>Before ordering</h3>
        <p>Check the installed brake package and companion hardware.</p>
        <a href="#verification" data-cta="job_parts">Review the basket</a>
      </div>
    </div>
  </div>;
}

const basketScenarios = [
  ["Factory brakes", false], ["Configuration unknown", false], ["Steel conversion", true],
] as const;

export function PartsWorkbench() {
  const [selected, setSelected] = useState(0);
  const { solution } = buildPilotCase(car, "repair", true, basketScenarios[selected][1]);
  const ready = selected === 0;
  return <div className="commerce-board commerce-primary-visual parts-workbench">
    <div className="commerce-board-label"><span><i /> Front brake basket</span><span>ILLUSTRATIVE</span></div>
    <div className="commerce-controls" role="group" aria-label="Brake configuration">
      {basketScenarios.map(([label], index) => <button key={label} type="button" aria-pressed={selected === index} onClick={() => setSelected(index)}>{label}</button>)}
    </div>
    <ul className="pilot-list workbench-lines" aria-label="Basket lines">
      {solution.requirements.map(item => {
        const candidate = item.candidates.find(part => part.reference === item.selected);
        return <li key={item.component}>
          <strong>{item.requiredUnits ? `${item.requiredUnits} × ` : ""}{pilotRequirementLabel(item.component)}</strong>
          <span>{ready && candidate ? candidate.reference : "Application to confirm"}</span>
          <span className="workbench-status" data-supported={Boolean(ready && candidate)}>{ready && candidate ? "Supported" : item.relationship === "OPTIONAL" ? "Check if required" : "Needs evidence"}</span>
        </li>;
      })}
    </ul>
    <div className="commerce-result" aria-live="polite">
      <strong>{ready ? "Sample basket ready for review" : "Basket on hold"}</strong>
      <span>{selected === 1 ? "Which brake package is installed?" : selected === 2 ? "Supplier application required for the conversion." : "Factory equipment record and sample catalog support the selected parts."}</span>
    </div>
  </div>;
}
