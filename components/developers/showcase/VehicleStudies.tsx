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
export function AdaptiveStudy({ before, after }: { before: string; after: string }) {
  const [i, set] = useState(0);
  const states = [
    ["Previous state", "Factory identity only", before, "Brake equipment has no supporting record."],
    [
      "Incoming evidence",
      "Installation record",
      "PENDING",
      "Work order F-01 declares demonstration brake package A.",
    ],
    [
      "Verification outcome",
      "Application compared",
      after,
      "The fitment evaluator compares the recorded configuration with the application condition.",
    ],
    [
      "Updated state",
      "Pad applicability",
      after,
      "The assessment changes for DEMO-458-PAD-A. Unrelated component relationships stay as recorded.",
    ],
  ];
  return (
    <>
      <Choices name="Evidence update" value={i} change={set} labels={states.map((x) => x[0])} />
      <div className="adaptive-flow" key={i}>
        <div>
          <small>{states[i][1]}</small>
          <h3>{states[i][2]}</h3>
        </div>
        <p>{states[i][3]}</p>
      </div>
      <p className="source-note">
        Fixture replay · Re-evaluates a catalog relationship. Persistent vehicle updates, retrieval tuning and
        language-model training are separate processes.
      </p>
    </>
  );
}
const uses = [
  [
    "Vehicle owners",
    "Understand the next check",
    "A driver reports slow cranking. Add an observation and follow the shared shop investigation.",
    "Consumer mechanic",
    "/mechanic",
  ],
  [
    "Dealerships",
    "Inspect an acquisition record",
    "Compare factory identity with the latest documented equipment before relying on a vehicle description.",
    "Illustrative acquisition workflow",
    "#lifetime",
  ],
  [
    "Service shops",
    "Interpret workshop measurements",
    "Move from an electrical reading to a reproducible calculation or a conditional diagnostic check.",
    "Service shop evaluation",
    "/developers/workflows?workflow=service-shop",
  ],
  [
    "Parts suppliers",
    "Resolve a counter inquiry",
    "Match the installed equipment to a catalog application and inspect the unresolved conditions.",
    "Retailer playground",
    "/developers/assistant",
  ],
  [
    "Insurance companies",
    "Review a modification claim",
    "Inspect the synthetic work order and its revision history. Claims adjudication requires an authorized integration.",
    "Illustrative record review",
    "#lifetime",
  ],
  [
    "Transportation providers",
    "Identify missing handling information",
    "Model identity alone cannot establish clearance or loading requirements for a modified car. Request a measured record.",
    "Illustrative handling inquiry",
    "#vehicle",
  ],
];
export function ApplicationsStudy() {
  const [i, set] = useState(3);
  const r = uses[i];
  return (
    <>
      <Choices name="Application audience" value={i} change={set} labels={uses.map((x) => x[0])} />
      <div className="application-spread">
        <Image
          src="/images/models/ferrari/458-italia/hero.jpg"
          width={900}
          height={900}
          alt="Ferrari 458 Italia model illustration"
        />
        <div key={i}>
          <small>{r[0]}</small>
          <h3>{r[1]}</h3>
          <p>{r[2]}</p>
          <a href={r[4]}>{r[3]} →</a>
        </div>
      </div>
    </>
  );
}
