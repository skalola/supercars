"use client";
import Image from "next/image";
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
export function AdaptiveStudy({
  before,
  after,
  references,
}: {
  before: string;
  after: string;
  references: string[];
}) {
  const [step, setStep] = useState(0);
  const [hasWorkOrder, setHasWorkOrder] = useState(false);
  const [inCart, setInCart] = useState(false);
  const supported = (hasWorkOrder ? after : before) === "SUPPORTED";

  return (
    <figure className="pilot-vehicle-check">
      <header>
        <p>“The front brakes squeal when I slow down.”</p>
        <Choices
          name="Agent checks"
          value={step}
          change={setStep}
          labels={["Check the vehicle", "Read the work order", "Confirm the part"]}
        />
      </header>
      <div className="pilot-vehicle-scene">
        <div className="pilot-vehicle-photo">
          <Image
            src="/images/models/ferrari/458-italia/hero.jpg"
            alt="Ferrari 458 Italia used in the sample inquiry"
            fill
            sizes="(max-width: 760px) 100vw, 48vw"
          />
          <span>{step === 0 ? "VIN lookup" : step === 1 ? "Service history" : "Catalog fitment"}</span>
        </div>
        <div className="pilot-vehicle-evidence">
          <div aria-live="polite">
            {step === 0 && (
              <>
                <small>Vehicle identified</small>
                <h3>2014 Ferrari 458 Italia</h3>
                <p>Inspection finding · Worn front pads</p>
                <p className="pilot-vehicle-status">
                  {hasWorkOrder ? "Work order linked to this VIN" : "Brake package needs confirmation"}
                </p>
              </>
            )}
            {step === 1 && (
              <>
                <div className="pilot-vehicle-document">
                  <small>Work order · F-01</small>
                  <h3>Brake package A installed</h3>
                  <dl>
                    <div><dt>Vehicle record</dt><dd>Same VIN</dd></div>
                    <div><dt>Installed hardware</dt><dd>Package A</dd></div>
                  </dl>
                </div>
                {hasWorkOrder && <p className="pilot-vehicle-status">Work order added to the check</p>}
              </>
            )}
            {step === 2 && (
              <>
                <small>Catalog result</small>
                <h3>{supported ? "Matching pad found" : "Brake package needs confirmation"}</h3>
                <p>{supported ? "DEMO-458-PAD-A · Front brake pad set" : "Check the work order before quoting a part."}</p>
                {supported && <p className="pilot-vehicle-status">✓ Brake package A matches the catalog</p>}
              </>
            )}
          </div>
          {step === 0 && <button className="run-button" type="button" onClick={() => setStep(1)}>Open the work order</button>}
          {step === 1 && (
            <button className="run-button" type="button" onClick={() => { setHasWorkOrder(true); setStep(2); }}>
              Use work order to check fitment
            </button>
          )}
          {step === 2 && (
            <>
              {supported ? (
                <button className="run-button" type="button" onClick={() => setInCart(!inCart)}>
                  {inCart ? "Remove from sample cart" : "Add to sample cart"}
                </button>
              ) : (
                <button className="run-button" type="button" onClick={() => setStep(1)}>Open the work order</button>
              )}
              {inCart && <p role="status">1 front brake pad set in the sample cart.</p>}
            </>
          )}
        </div>
      </div>
      <div className="pilot-evidence-trace">
        <Choices
          name="Compare fitment evidence"
          value={hasWorkOrder ? 1 : 0}
          change={(value) => {
            setHasWorkOrder(value === 1);
            setStep(2);
            if (value === 0) setInCart(false);
          }}
          labels={["VIN only", "VIN + work order"]}
        />
        <p aria-live="polite">
          <strong>{supported ? "Fitment confirmed" : "Fitment unresolved"}</strong>
          {hasWorkOrder
            ? " · F-01 identifies the installed package for the catalog check."
            : " · Factory identity leaves the installed brake package open."}
        </p>
        {supported && references.length > 0 && (
          <details>
            <summary>Inspect the catalog evidence</summary>
            <ul>{references.map((reference) => <li key={reference}>{reference}</li>)}</ul>
          </details>
        )}
      </div>
      <figcaption>Sample inspection, work order, and catalog. Retail checkout is planned.</figcaption>
    </figure>
  );
}

const businessWorkflows = [
  {
    audience: "Automakers",
    title: "Stay useful to owners after the sale",
    input: "Factory configuration and authorized service history",
    output: "VIN-specific maintenance and service follow-up",
    measure: "Start with one vehicle line. Track how often the record supports a useful next service action.",
  },
  {
    audience: "Parts manufacturers",
    title: "Find where the catalog leaves fitment open",
    input: "Application rules and evidence of installed equipment",
    output: "Supported matches, exclusions, and coverage gaps",
    measure: "Start with a part family. Review unsupported cases to find where application rules need more detail.",
  },
  {
    audience: "Parts retailers",
    title: "Give the parts counter a quote it can explain",
    input: "A buyer’s inquiry, VIN context, and authorized catalog",
    output: "An evidence-backed part recommendation and draft quote",
    measure: "Start with a counter workflow. Track time to quote and how often staff need another fitment check.",
  },
];

export function ApplicationsStudy() {
  const [index, setIndex] = useState(0);
  const workflow = businessWorkflows[index];
  return (
    <div className="pilot-business-study">
      <Choices name="Choose your business" value={index} change={setIndex} labels={businessWorkflows.map(({ audience }) => audience)} />
      <div aria-live="polite">
        <h3>{workflow.title}</h3>
        <dl>
          <div><dt>What your team brings</dt><dd>{workflow.input}</dd></div>
          <div><dt>What your team gets</dt><dd>{workflow.output}</dd></div>
        </dl>
        <p>{workflow.measure}</p>
      </div>
    </div>
  );
}
