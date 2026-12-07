"use client";
import { useState } from "react";
import type { identityStudies } from "./identity-study";
import type { componentStudy, verificationStudies, LabComponent } from "./vehicle-lab";
import { EvidenceDetails } from "./EvidenceDetails";

import { Choices } from "./Choices";
export function VehicleStudy({ studies }: { studies: Awaited<ReturnType<typeof identityStudies>> }) {
  const [i, set] = useState(0);
  const row = studies[i];
  return (
    <>
      <Choices labels={studies.map((s) => s.label)} value={i} change={set} name="Identity scenario" />
      <div className="identity-spread">
        <figure>
          <div className="identity-plate">
            <span>Catalog identity</span>
            <strong>{row.model}</strong>
            <code>{row.context}</code>
          </div>
          <figcaption>{row.source} · model lookup</figcaption>
        </figure>
        <div className="study-result" key={i}>
          <small>{row.status} · model identity</small>
          <h3>{row.candidates.join(" / ") || "No catalog match"}</h3>
          <p>{row.question}</p>
          <EvidenceDetails
            title="Inspect identity evidence"
            rows={[
              { label: "Candidates", value: row.candidates.join(" · ") },
              {
                label: "Still unresolved",
                value: row.attributes.join(", ") || "No missing model attributes",
              },
              { label: "Source", value: row.source },
            ]}
          />
        </div>
      </div>
    </>
  );
}

const history = [
  [
    "Factory identity",
    "458 Italia · 2014",
    "The factory record identifies the vehicle; original brake equipment is unspecified.",
    "Factory identity record",
    "Unknown",
  ],
  [
    "Installation",
    "Brake package A installed",
    "A synthetic work order records the installation of demonstration brake package A.",
    "Work order F-01",
    "Package A recorded",
  ],
  [
    "Inspection",
    "Installation corroborated",
    "A dated inspection confirms the same brake package remains installed.",
    "Inspection F-02",
    "Package A recorded",
  ],
  [
    "Removal",
    "Package A removed",
    "A later work order records removal. The replacement equipment has no application record.",
    "Work order F-03",
    "Replacement unknown",
  ],
  [
    "Replacement",
    "Replacement documented",
    "A later synthetic inspection identifies the replacement as package A. The matching application can be evaluated again.",
    "Inspection F-04",
    "Package A identified",
  ],
];
export function LifetimeStudy() {
  const [i, set] = useState(0);
  const e = history[i];
  return (
    <>
      <div className="lab-caption">
        <span>Illustrative vehicle ledger</span>
        <span>Synthetic records</span>
      </div>
      <Choices name="Vehicle history event" labels={history.map((x) => x[0])} value={i} change={set} />
      <div className="comparison" key={i}>
        <div>
          <small>Factory configuration</small>
          <h3>2014 Ferrari 458 Italia</h3>
          <p>Original brake option unspecified.</p>
        </div>
        <div>
          <small>Current configuration</small>
          <h3>{e[4]}</h3>
          <p>{e[2]}</p>
          <details>
            <summary>Event evidence</summary>
            {e[3]} · {e[1]}
          </details>
        </div>
      </div>
    </>
  );
}

type PartCase = {
  name: LabComponent;
  known: ReturnType<typeof componentStudy>;
  other: ReturnType<typeof componentStudy>;
  unknown: ReturnType<typeof componentStudy>;
};
export function FitmentStudy({ parts }: { parts: PartCase[] }) {
  const [i, set] = useState(0),
    [answer, setAnswer] = useState(0);
  const selected = parts[i],
    matches = answer === 1 ? selected.known : answer === 2 ? selected.other : selected.unknown;
  return (
    <>
      <Choices name="Component family" labels={parts.map((p) => p.name)} value={i} change={set} />
      <div className="fitment-layout">
        <div>
          <small>Vehicle context</small>
          <h3>2014 Ferrari 458 Italia</h3>
          {i === 0 && (
            <>
              <p>Which brake package is currently installed?</p>
              <Choices
                name="Equipment clarification"
                labels={["Unknown", "Package A", "Other equipment"]}
                value={answer}
                change={setAnswer}
              />
            </>
          )}
        </div>
        <div className="study-result" key={i + "-" + answer}>
          <small>Catalog assessment</small>
          {matches.length ? (
            matches.map((m) => (
              <div className="part-row" key={m.reference}>
                <strong>{m.reference}</strong>
                <span>{m.result.status}</span>
                <details>
                  <summary>Application evidence</summary>
                  <p>
                    {m.result.evidence.join(", ")} ·{" "}
                    {m.result.conditions.join(", ") ||
                      (m.result.status === "SUPPORTED"
                        ? "Vehicle and documented requirements matched."
                        : "No applicable configuration record.")}
                  </p>
                </details>
              </div>
            ))
          ) : (
            <>
              <h3>Applicability unknown</h3>
              <p>
                The pilot catalog contains no {selected.name.toLowerCase()} application for this vehicle. A
                supplier application and configuration record are required.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}

export function VerificationStudy({ cases }: { cases: ReturnType<typeof verificationStudies> }) {
  const [i, set] = useState(0);
  const c = cases[i];
  return (
    <>
      <Choices name="Verification scenario" labels={cases.map((x) => x.label)} value={i} change={set} />
      <div className="verification-spread" key={i}>
        <div>
          <small>Incoming claim</small>
          <blockquote>{c.claim}</blockquote>
          <p>
            {c.label === "Conflicting specifications"
              ? "Source · Synthetic bench specification records."
              : "Source · Ferrari demonstration v2, synthetic validation input."}
          </p>
        </div>
        <div>
          <small>{c.tool}</small>
          <h3>{c.outcome}</h3>
          <p>{c.detail}</p>
          <EvidenceDetails
            title="Inspect source records"
            rows={[
              { label: "Validator input", value: c.inputs.join(" · ") },
              { label: "Evidence", value: c.evidence.join(" · ") || "No supporting application reference." },
              { label: "Evaluation", value: "Deterministic, local fixture evaluation." },
            ]}
          />
        </div>
      </div>
    </>
  );
}
export function AdaptiveStudy({ before, after }: { before: string; after: string }) {
  const [step, setStep] = useState(0);
  const [evidence, setEvidence] = useState(0);
  const [inCart, setInCart] = useState(false);
  const hasWorkOrder = evidence === 1;
  const supported = (hasWorkOrder ? after : before) === "SUPPORTED";

  return (
    <figure className="pilot-brain">
      <div className="pilot-brain-brief">
        <strong>Sample case · 2014 Ferrari 458 Italia</strong>
        <p>“The front brakes squeal when I slow down.”</p>
      </div>
      <Choices
        name="Case steps"
        value={step}
        change={setStep}
        labels={["Investigate the symptom", "Verify fitment", "Build the quote"]}
      />
      <div className="pilot-case-step">
        {step === 0 && (
          <ol className="pilot-brain-steps">
            <li><small>Next check</small><h3>Inspect front brakes</h3></li>
            <li><small>Inspection finding</small><h3>Worn front pads</h3></li>
            <li className="pilot-brain-outcome"><small>Supported repair</small><h3>Replace front pads</h3><p>Confirm fitment before quoting.</p></li>
          </ol>
        )}
        {step === 1 && (
          <>
            <Choices
              name="Vehicle evidence"
              value={evidence}
              change={(value) => {
                setEvidence(value);
                setInCart(false);
              }}
              labels={["VIN only", "VIN + work order"]}
            />
            <ol className="pilot-brain-steps" aria-live="polite">
              <li><small>VIN lookup</small><h3>2014 Ferrari 458 Italia</h3></li>
              <li>
                <small>Installed equipment</small>
                <h3>{hasWorkOrder ? "Brake package A" : "Unconfirmed"}</h3>
                {hasWorkOrder && <p>Confirmed by work order.</p>}
              </li>
              <li className="pilot-brain-outcome">
                <small>Catalog result</small>
                <h3>{supported ? "Matching pad found" : "Brake package needs confirmation"}</h3>
                <p>{supported ? "DEMO-458-PAD-A" : "Which brake package is installed?"}</p>
              </li>
            </ol>
          </>
        )}
        {step === 2 && (
          <ol className="pilot-brain-steps">
            <li>
              <small>Recommended part</small>
              <h3>{supported ? "Front brake pad set" : "Confirm fitment first"}</h3>
              {supported && <p>DEMO-458-PAD-A</p>}
            </li>
            <li>
              <h3>Draft cart</h3>
              <button className="run-button" type="button" disabled={!supported} onClick={() => setInCart(!inCart)}>
                {inCart ? "Remove from sample cart" : "Add to sample cart"}
              </button>
              <p role="status">{inCart ? "1 front brake pad set in the sample cart." : "Sample cart is empty."}</p>
            </li>
            <li className="pilot-brain-outcome">
              <small>VIN history</small>
              <h3>Carry the evidence forward</h3>
              <p>Link the work order and record the installation once confirmed.</p>
            </li>
          </ol>
        )}
      </div>
      <figcaption>Illustrative diagnosis and vehicle records. Retail checkout is planned.</figcaption>
    </figure>
  );
}

export function ApplicationsStudy() {
  return (
    <div className="pilot-workflows">
      <article><small>Automakers</small><h3>Track service over a vehicle’s life</h3><p>VIN history → Service follow-up</p></article>
      <article><small>Parts manufacturers</small><h3>Close catalog coverage gaps</h3><p>Installed equipment → Fitment rules</p></article>
      <article><small>Parts retailers</small><h3>Quote with fitment evidence</h3><p>Supported match → Draft quote</p></article>
    </div>
  );
}
