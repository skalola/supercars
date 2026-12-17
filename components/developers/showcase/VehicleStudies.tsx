"use client";
import Image from "next/image";
import { useState } from "react";
import type { identityStudies } from "./identity-study";
import type { componentStudy, verificationStudies, LabComponent } from "./vehicle-lab";
import { EvidenceDetails } from "./EvidenceDetails";

import { usePilotAudience } from "./PilotAudience";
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
  alternative,
  partReference,
  fields,
}: {
  before: string;
  after: string;
  alternative: { configuration: string; status: string };
  partReference: string;
  fields: readonly { label: string; source: string; rule: string }[];
}) {
  const [selectedSource, selectSource] = useState(0);
  const [inCart, setInCart] = useState(false);
  const supported = [before, after, alternative.status][selectedSource] === "SUPPORTED";

  function compareSources(value: number) {
    selectSource(value);
    setInCart(false);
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
        <Choices name="Evidence in use" value={selectedSource} change={compareSources} labels={["VIN only", "F-01 · Package A", "F-02 · Package B"]} />
      </div>

      <div className="pilot-fitment-sources" data-fitment={supported ? "match" : selectedSource === 2 ? "different" : "unknown"}>
        <section className="pilot-fitment-source" aria-label="Sample work order">
          <header><span>{selectedSource === 0 ? "Factory record" : "Sample work order"}</span><strong>{["VIN lookup", "F-01", "F-02"][selectedSource]}</strong></header>
          <dl>
            {fields.map(({ label, source }, index) => (
              <div key={label} data-highlight={index === 2} data-pending={index === 2 && !supported}>
                <dt>{index === 2 ? "Installed package" : label}</dt>
                <dd>{index === 2 ? (selectedSource === 0 ? "Unverified" : selectedSource === 2 ? alternative.configuration : source) : source}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="pilot-fitment-source" aria-label="Sample catalog application">
          <header><span>Catalog application</span><strong>{partReference}</strong></header>
          <dl>
            {fields.map(({ label, rule }, index) => (
              <div key={label} data-highlight={index === 2} data-pending={index === 2 && !supported}>
                <dt>{index === 2 ? "Required package" : label}</dt>
                <dd>{rule}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <div className="pilot-fitment-result">
        <div aria-live="polite">
          <strong>{supported ? "Fitment confirmed" : selectedSource === 2 ? "No verified match for this part" : "Fitment unresolved"}</strong>
          <p>{supported
            ? "Package A matches the catalog rule. The part can go into a draft cart."
            : selectedSource === 2
              ? "F-02 records package B. This catalog application requires package A. Check for a different part."
              : "The VIN identifies the vehicle. The agent still needs the installed brake package."}</p>
        </div>
        {supported ? (
          <button className="run-button" type="button" onClick={() => setInCart(!inCart)}>
            {inCart ? "Remove from sample cart" : "Add to sample cart"}
          </button>
        ) : selectedSource === 0 ? (
          <button className="run-button" type="button" onClick={() => compareSources(1)}>Check work order F-01</button>
        ) : null}
        {inCart && <p role="status">1 front brake pad set in the sample cart.</p>}
      </div>
    </figure>
  );
}

const businessWorkflows = [
  {
    id: "maintenance",
    audience: "Automakers",
    partner: "vehicle-manufacturers" as const,
    title: "Certified used vehicles",
    stages: [
      { label: "CPO inventory", detail: "VIN roster and current odometer readings", artifact: [["Inventory unit", "CPO-02"], ["Odometer", "41,300 mi"]] },
      { label: "Maintenance timing", detail: "Compare recorded service against an authorized interval", artifact: [["Last service", "36,000 mi"], ["Service interval", "6,000 mi"]] },
      { label: "Service priorities", detail: "Flag vehicles approaching a scheduled service", artifact: [["Status", "Service due soon"], ["Distance remaining", "700 mi"]] },
    ],
    pilot: {
      title: "Prioritize maintenance for one certified used vehicle list",
      inputs: "A sample VIN roster, odometer readings, and authorized service records.",
      result: "Vehicles due for service or missing history.",
      metric: "Share of vehicles with an actionable service priority.",
    },
  },
  {
    id: "catalog",
    audience: "Parts manufacturers",
    partner: "parts-manufacturers" as const,
    title: "Catalog validation",
    stages: [
      { label: "Application file", detail: "SKU, vehicle configuration, and fitment rules", artifact: [["Part", "DEMO-458-PAD-A"], ["Vehicle", "2014 Ferrari 458 Italia"]] },
      { label: "Coverage check", detail: "Compare proposed applications against catalog evidence", artifact: [["Application rule", "Brake package A"], ["Submitted package", "Missing"]] },
      { label: "Review queue", detail: "Flag missing, excluded, or conflicting applications before publishing", artifact: [["Application", "Needs configuration"], ["Next action", "Verify installed package"]] },
    ],
    pilot: {
      title: "Check fitment coverage for one part family",
      inputs: "One catalog extract and a set of known vehicle configurations.",
      result: "Supported matches and the applications that need more evidence.",
      metric: "Share of applications left unresolved.",
    },
  },
  {
    id: "retailer",
    audience: "Parts retailers",
    partner: "parts-retailers" as const,
    title: "Parts counter",
    stages: [
      { label: "Parts inquiry", detail: "Vehicle context, installed equipment, and requested part", artifact: [["Vehicle", "2014 Ferrari 458 Italia"], ["Requested part", "Front brake pads"]] },
      { label: "Verify fitment", detail: "Check the installed package against an application rule", artifact: [["Work order", "F-01 · Package A"], ["Catalog check", "Fitment confirmed"]] },
      { label: "Draft cart", detail: "Add the supported part with its evidence for review", artifact: [["Draft cart", "DEMO-458-PAD-A"], ["Evidence", "Work order F-01"]] },
    ],
    pilot: {
      title: "Test a parts counter cart workflow",
      inputs: "Sample buyer inquiries, VIN context, and an authorized catalog.",
      result: "Draft carts with the recommended part and supporting evidence.",
      metric: "Median time to an evidence-backed cart.",
    },
  },
  {
    id: "maintenance",
    audience: "Dealers",
    partner: "dealers" as const,
    title: "Pre-sale inspection",
    stages: [
      { label: "Inventory", detail: "Resolve an inventory VIN against its factory build", artifact: [["Unit", "D-24"], ["Source", "Vehicle record"]] },
      { label: "Review history", detail: "Check documented service against the current odometer", artifact: [["Odometer", "34,200 mi"], ["Last service", "Unknown"]] },
      { label: "Assign follow-up", detail: "Request missing evidence before approving work", artifact: [["Status", "Needs review"], ["Action", "Request service history"]] },
    ],
    pilot: {
      title: "Review one dealership inventory list",
      inputs: "A sample inventory list, VINs and available service records.",
      result: "Vehicles ready for review and missing service history.",
      metric: "Share of inventory with a documented next step.",
    },
  },
  {
    id: "maintenance",
    audience: "Service shops",
    partner: "service-platforms" as const,
    title: "Service intake",
    stages: [
      { label: "Intake", detail: "Check the service request against vehicle history", artifact: [["Odometer", "38,200 mi"], ["Last service", "32,000 mi"]] },
      { label: "Review schedule", detail: "Apply the documented interval for this configuration", artifact: [["Interval", "6,000 mi"], ["Status", "Service due"]] },
      { label: "Request approval", detail: "Prepare the service request for the advisor", artifact: [["Next step", "Confirm appointment"], ["Booking", "Pending"]] },
    ],
    pilot: {
      title: "Review a service request before booking",
      inputs: "A sample VIN, service interval and maintenance history.",
      result: "A due service or the records needed to assess it.",
      metric: "Share of requests ready for advisor review.",
    },
  },
];

function useWorkflow() {
  const { partner, selectPartner } = usePilotAudience();
  const index = Math.max(0, businessWorkflows.findIndex(row => row.partner === partner));
  const select = (i: number) => selectPartner(businessWorkflows[i].partner);
  return { index, select, workflow: businessWorkflows[index] };
}

export function ApplicationsStudy() {
  const { index, select, workflow } = useWorkflow();
  return <ApplicationSteps key={workflow.partner} index={index} select={select} workflow={workflow} />;
}

function ApplicationSteps({ index, select, workflow }: ReturnType<typeof useWorkflow>) {
  const [stage, setStage] = useState(0);

  return (
    <figure className="pilot-diagram application-circuit">
      <Choices
        name="Explore an application"
        labels={businessWorkflows.map(({ audience }) => audience)}
        value={index}
        change={select}
      />
      <div className="application-circuit-body">
        <div className="application-circuit-path" role="group" aria-label="Workflow steps">
          {workflow.stages.map(({ label }, step) => (
            <button key={label} type="button" aria-pressed={stage === step} onClick={() => setStage(step)}>
              {label}
            </button>
          ))}
        </div>
        <div className="application-circuit-output" aria-live="polite">
          <small>{workflow.title}</small>
          <strong>{workflow.stages[stage].detail}</strong>
          <dl className="application-circuit-artifact">
            {workflow.stages[stage].artifact.map(([label, value]) => (
              <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          {stage < workflow.stages.length - 1 && (
            <button className="run-button" type="button" onClick={() => setStage(stage + 1)}>Follow the workflow →</button>
          )}
        </div>
      </div>
      <figcaption><a href={`?sample=${workflow.id}&partner=${workflow.partner}#pilot-demo`}>Try this document sample →</a></figcaption>
    </figure>
  );
}

export function PilotOffer() {
  const { index, select, workflow: { pilot } } = useWorkflow();

  return (
    <div className="pilot-offer">
      <Choices name="Choose your pilot audience" labels={businessWorkflows.map(({ audience }) => audience)} value={index} change={select} />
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
