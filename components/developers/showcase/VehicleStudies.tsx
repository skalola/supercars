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
  partReference,
  fields,
}: {
  before: string;
  after: string;
  partReference: string;
  fields: readonly { label: string; source: string; rule: string }[];
}) {
  const [field, setField] = useState(2);
  const [hasWorkOrder, setHasWorkOrder] = useState(false);
  const [inCart, setInCart] = useState(false);
  const supported = (hasWorkOrder ? after : before) === "SUPPORTED";

  function compareSources(value: number) {
    setHasWorkOrder(value === 1);
    if (value === 0) setInCart(false);
  }

  return (
    <figure className="pilot-fitment">
      <div className="pilot-fitment-vehicle">
        <div className="pilot-fitment-thumb">
          <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="" fill sizes="115px" />
        </div>
        <div>
          <small>VIN lookup</small>
          <h3>2014 Ferrari 458 Italia</h3>
          <p>Inspection finding · Worn front pads</p>
        </div>
      </div>
      <div className="pilot-fitment-controls">
        <Choices name="Evidence in use" value={hasWorkOrder ? 1 : 0} change={compareSources} labels={["VIN only", "VIN + work order"]} />
        <Choices name="Highlight matching fields" value={field} change={setField} labels={fields.map(({ label }) => label)} />
      </div>

      <div className="pilot-fitment-sources">
        <section className="pilot-fitment-source" aria-label="Sample work order">
          <header><span>Sample work order</span><strong>F-01</strong></header>
          <dl>
            {fields.map(({ label, source }, index) => (
              <div key={label} data-highlight={field === index} data-pending={index === 2 && !hasWorkOrder}>
                <dt>{index === 2 ? "Installed package" : label}</dt>
                <dd>{source}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="pilot-fitment-source" aria-label="Sample catalog application">
          <header><span>Catalog application</span><strong>{partReference}</strong></header>
          <dl>
            {fields.map(({ label, rule }, index) => (
              <div key={label} data-highlight={field === index} data-pending={index === 2 && !hasWorkOrder}>
                <dt>{index === 2 ? "Required package" : label}</dt>
                <dd>{rule}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="pilot-fitment-result">
        <div aria-live="polite">
          <strong>{supported ? "Fitment confirmed" : "Fitment unresolved"}</strong>
          <p>{supported ? "F-01 confirms the installed package matches the catalog rule." : "The VIN leaves the installed brake package open. Add F-01 to compare it."}</p>
        </div>
        {supported ? (
          <button className="run-button" type="button" onClick={() => setInCart(!inCart)}>
            {inCart ? "Remove from sample cart" : "Add to sample cart"}
          </button>
        ) : (
          <button className="run-button" type="button" onClick={() => compareSources(1)}>Use the work order</button>
        )}
        {inCart && <p role="status">1 front brake pad set in the sample cart.</p>}
      </div>
    </figure>
  );
}

const businessWorkflows = [
  {
    audience: "Automakers",
    title: "Vehicle lifecycle",
    outcome: "Use service history to make the next owner follow-up relevant.",
    measure: "Pilot measure · Useful service actions per vehicle line",
    pilot: {
      title: "Test service follow-up for one vehicle line",
      inputs: "A sample set of VINs and authorized service records.",
      result: "VIN-specific next service actions for your team to review.",
      metric: "Share of VINs with a useful service action.",
    },
  },
  {
    audience: "Parts manufacturers",
    title: "Catalog coverage",
    outcome: "See which applications your catalog supports and where it needs evidence.",
    measure: "Pilot measure · Unresolved applications by part family",
    pilot: {
      title: "Check fitment coverage for one part family",
      inputs: "One catalog extract and a set of known vehicle configurations.",
      result: "Supported matches and the applications that need more evidence.",
      metric: "Share of applications left unresolved.",
    },
  },
  {
    audience: "Parts retailers",
    title: "Quote preparation",
    outcome: "Give the counter team a part it can quote with fitment evidence.",
    measure: "Pilot measure · Time to quote and repeat fitment checks",
    pilot: {
      title: "Test quotes for one parts counter",
      inputs: "Sample buyer inquiries, VIN context, and an authorized catalog.",
      result: "Draft quotes with the recommended part and supporting evidence.",
      metric: "Median time to an evidence-backed quote.",
    },
  },
];

export function ApplicationsStudy() {
  const [index, setIndex] = useState(0);
  const workflow = businessWorkflows[index];
  return (
    <figure className="pilot-diagram pilot-applications">
      <div className="pilot-diagram-entry">Lifetime VIN record</div>
      <div className="pilot-diagram-branches" role="group" aria-label="Explore an application">
        {businessWorkflows.map(({ audience, title }, step) => (
          <button key={audience} type="button" aria-label={audience} aria-pressed={index === step} onClick={() => setIndex(step)}>
            <span>{audience}</span>
            <strong>{title}</strong>
          </button>
        ))}
      </div>

      <div className="pilot-visual-stage" aria-live="polite">
        {index === 0 && (
          <ol className="pilot-visual-flow" aria-label="Lifetime VIN record">
            <li><small>Factory</small><strong>VIN record created</strong></li>
            <li><small>Service</small><strong>Installation recorded</strong></li>
            <li><small>Next visit</small><strong>Service follow-up</strong></li>
          </ol>
        )}
        {index === 1 && (
          <div className="pilot-application-sheet">
            <strong>Application coverage</strong>
            <dl className="pilot-evidence-graphic">
              <div><dt>Vehicle</dt><dd>Ferrari 458 Italia</dd></div>
              <div><dt>Package A</dt><dd>✓ Supported</dd></div>
              <div><dt>Unlisted package</dt><dd>Evidence needed</dd></div>
            </dl>
          </div>
        )}
        {index === 2 && (
          <div className="pilot-application-sheet">
            <strong>Draft quote</strong>
            <dl className="pilot-evidence-graphic">
              <div><dt>Vehicle</dt><dd>Ferrari 458 Italia</dd></div>
              <div><dt>Front brake pad set</dt><dd>DEMO-458-PAD-A</dd></div>
              <div><dt>Fitment</dt><dd>✓ Work order F-01</dd></div>
            </dl>
          </div>
        )}
        <p className="pilot-visual-caption">{workflow.outcome}<span>{workflow.measure}</span></p>
      </div>
    </figure>
  );
}

export function PilotOffer() {
  const [index, setIndex] = useState(0);
  const { pilot } = businessWorkflows[index];

  return (
    <div className="pilot-offer">
      <Choices name="Choose your pilot audience" labels={businessWorkflows.map(({ audience }) => audience)} value={index} change={setIndex} />
      <div aria-live="polite">
        <h3>{pilot.title}</h3>
        <dl>
          <div><dt>What to bring</dt><dd>{pilot.inputs}</dd></div>
          <div><dt>What to review</dt><dd>{pilot.result}</dd></div>
          <div><dt>What to measure</dt><dd>{pilot.metric}</dd></div>
        </dl>
      </div>
      <div className="show-actions">
        <a className="show-primary" href="#pilot-demo">Try the sample inquiry ↓</a>
        <a href="#enterprise-plans">Compare plans and sign up ↓</a>
      </div>
    </div>
  );
}
