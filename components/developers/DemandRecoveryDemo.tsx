"use client";

import { useState } from "react";
import {
  DEMAND_RECOVERY_DEMO,
  evaluateDemandRecovery,
  type RecoveryContextMode,
} from "@/modules/demand-recovery/domain/recovery-decision";

export function DemandRecoveryDemo() {
  const [mode, setMode] = useState<RecoveryContextMode>("FACTORY_VIN_ONLY");
  const decision = evaluateDemandRecovery(mode);

  return (
    <section id="demand-recovery-demo" className="developer-section developer-decision-demo" aria-labelledby="recovery-demo-title">
      <div className="developer-decision-intro">
        <p className="developer-kicker">Worked decision · demonstration data</p>
        <h2 id="recovery-demo-title">Recover a request blocked by vehicle configuration.</h2>
        <p>{DEMAND_RECOVERY_DEMO.request}</p>
        <div className="developer-context-toggle" role="group" aria-label="Vehicle evidence context">
          <button className={mode === "FACTORY_VIN_ONLY" ? "is-active" : ""} type="button" onClick={() => setMode("FACTORY_VIN_ONLY")}>Factory VIN only</button>
          <button className={mode === "CONFIRMED_VEHICLE_HISTORY" ? "is-active" : ""} type="button" onClick={() => setMode("CONFIRMED_VEHICLE_HISTORY")}>Add confirmed history</button>
        </div>
      </div>

      <div className="developer-decision-grid">
        <article className="developer-panel">
          <p className="developer-kicker">Structured checks</p>
          <dl className="developer-decision-facts">
            <div><dt>Vehicle</dt><dd>{decision.vehicle.label}</dd></div>
            <div><dt>Candidate</dt><dd>{decision.candidate.label}</dd></div>
            <div><dt>Required configuration</dt><dd>{decision.candidate.requiredConfiguration}</dd></div>
            <div><dt>Part number</dt><dd>Not supplied in this demonstration</dd></div>
            <div><dt>Availability</dt><dd>Demonstration only — recheck required</dd></div>
          </dl>
          <p className="developer-warning">A matching VIN establishes factory identity, not the vehicle’s current private configuration.</p>
        </article>

        <article className="developer-panel developer-decision-result">
          <div><p className="developer-kicker">Decision</p><span className={`developer-decision-status status-${decision.disposition.toLowerCase()}`}>{formatStatus(decision.disposition)}</span></div>
          {decision.questions.length > 0 ? (
            <><h3>Ask one targeted question</h3><p>{decision.questions[0]}</p><p className="developer-muted">No product or transaction is prepared until that configuration is known.</p></>
          ) : (
            <><h3>Prepare, but do not execute</h3><p>Confirmed history satisfies the application condition. Prepare a two-item draft for human review, with price and live availability still unresolved.</p><p className="developer-muted">External messaging, quoting, ordering, and commitments remain blocked pending approval.</p></>
          )}
          <h3>Evidence used</h3>
          <ul className="developer-evidence-list">
            {decision.evidence.map((item) => <li key={item.id}><strong>{item.label}</strong><span>{item.source} · {item.status.toLowerCase()}</span></li>)}
          </ul>
        </article>
      </div>
      <p className="developer-warning">{decision.disclosure}</p>
    </section>
  );
}

function formatStatus(status: string) {
  return status.toLowerCase().replaceAll("_", " ");
}
