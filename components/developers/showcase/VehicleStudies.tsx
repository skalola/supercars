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
  const [index, setIndex] = useState(0);
  const hasWorkOrder = index === 1;
  const supported = (hasWorkOrder ? after : before) === "SUPPORTED";

  return (
    <figure className="pilot-brain">
      <div className="pilot-brain-brief">
        <strong>Parts inquiry</strong>
        <p>Which front brake pads fit this 458 Italia?</p>
      </div>
      <Choices
        name="Vehicle evidence"
        value={index}
        change={setIndex}
        labels={["VIN only", "VIN + work order"]}
      />
      <ol className="pilot-brain-steps" aria-live="polite">
        <li>
          <h3>Identify the car</h3>
          <p>VIN resolves to a 2014 Ferrari 458 Italia.</p>
        </li>
        <li>
          <h3>Check the evidence</h3>
          <p>
            {hasWorkOrder
              ? "The work order confirms brake package A. The sample catalog lists a pad for that package."
              : "The sample catalog requires the brake package. The VIN record leaves it open."}
          </p>
        </li>
        <li className="pilot-brain-outcome">
          <h3>{supported ? "Matching pad found" : "Brake package needs confirmation"}</h3>
          <p>{supported ? "Recommend DEMO-458-PAD-A for package A." : "Ask which brake package is installed."}</p>
        </li>
      </ol>
      <figcaption>Illustrative vehicle records and sample catalog</figcaption>
    </figure>
  );
}

export function ApplicationsStudy() {
  return (
    <dl className="pilot-benefits">
      <div>
        <dt>Automakers</dt>
        <dd>Use lifetime VIN records to stay useful to owners after the sale and guide service follow-up.</dd>
      </div>
      <div>
        <dt>Parts manufacturers</dt>
        <dd>Check where a part fits based on what’s installed and find gaps in catalog coverage.</dd>
      </div>
      <div>
        <dt>Parts retailers</dt>
        <dd>Give the parts counter a fitment recommendation and the evidence it needs to prepare a quote.</dd>
      </div>
    </dl>
  );
}
