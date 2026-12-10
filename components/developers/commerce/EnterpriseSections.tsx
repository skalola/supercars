"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { fitmentFixture } from "@/app/developers/homepage-config";
import { demoPadOffers, PadIllustration } from "./ProductReplay";

const workflows = [
  {
    label: "Parts retailers", app: "Retail storefront", result: "Compatible parts cart", value: "Resolve fitment before a part reaches the cart.",
    evidence: [
      { source: "Vehicle record", detail: "2014 Ferrari 458 Italia · Factory carbon-ceramic brakes", output: "Vehicle configuration" },
      { source: "Catalog application", detail: "DEMO-458-PAD-A supports the recorded factory brake package", output: "Fitment" },
      { source: "Retailer offer", detail: "Apex Heritage Parts · $195 per pack of two", output: "Draft cart" },
    ],
  },
  {
    label: "Service shops", app: "Shop management", result: "Prepared work order", value: "Carry technician findings into the job and preserve the completed service record.",
    evidence: [
      { source: "Technician finding", detail: "Replace front pads and rotors; confirm companion hardware", output: "Repair report" },
      { source: "Parts requirements", detail: "4 pads · 2 rotors · cleaner", output: "Job requirements" },
      { source: "Completion record", detail: "Authorized technician sign-off is required separately from booking", output: "Service history" },
    ],
  },
  {
    label: "Dealers & manufacturers", app: "Used vehicle inventory", result: "CPO assessment support", value: "Surface recorded condition, reconditioning work, and missing evidence before review.",
    evidence: [
      { source: "VIN and factory specs", detail: `${fitmentFixture.vehicle.vinLabel} · 4.5L V8 · factory brakes`, output: "Recorded" },
      { source: "Service log", detail: "Filter changed at 30,400 mi; next interval at 35,000 mi", output: "Needs attention" },
      { source: "Inspection record", detail: "Recorded brake work does not establish the full modification history", output: "Unknown" },
    ],
  },
  {
    label: "Automotive platforms", app: "Vehicle care application", result: "Embedded service recommendation", value: "Return a vehicle-specific answer inside the product your customer already uses.",
    evidence: [
      { source: "Vehicle context", detail: "2014 Ferrari 458 Italia · 34,900 mi", output: "Vehicle" },
      { source: "Completed maintenance", detail: "Engine air filter service recorded at 30,400 mi", output: "Evidence" },
      { source: "Maintenance interval", detail: "5,000 mi example interval applied to the service record", output: "Next service" },
    ],
  },
];

function ResultRow({ label, selected, children }: { label: string; selected: string; children: ReactNode }) {
  return <div className="workflow-result-row" data-highlighted={selected === label}><small>{label}</small><strong>{children}</strong></div>;
}

function WorkflowResult({ index, selected }: { index: number; selected: string }) {
  const [signedOff, setSignedOff] = useState(false);
  const [showPayload, setShowPayload] = useState(false);
  const offer = demoPadOffers[0];

  switch (index) {
    case 0:
      return <>
        <ResultRow label="Vehicle configuration" selected={selected}>458 Italia · Factory carbon-ceramic brakes</ResultRow>
        <ResultRow label="Fitment" selected={selected}>Catalog supports the recorded configuration</ResultRow>
        {offer && <div className="workflow-part">
          <PadIllustration />
          <ResultRow label="Draft cart" selected={selected}>Front pads · {offer.packages} packs · ${(offer.total / 100).toFixed(2)}</ResultRow>
        </div>}
      </>;
    case 1:
      return <>
        <ResultRow label="Repair report" selected={selected}>SCD-458-BR01 · Ready for review</ResultRow>
        <ResultRow label="Job requirements" selected={selected}>4 pads · 2 rotors · cleaner · confirm hardware</ResultRow>
        <div aria-live="polite"><ResultRow label="Service history" selected={selected}>{signedOff ? "Front brake work added to the demo service log" : "Separate technician sign-off required"}</ResultRow></div>
        <button type="button" className="agent-action" disabled={signedOff} onClick={() => setSignedOff(true)}>Demonstrate technician sign-off</button>
      </>;
    case 2:
      return <>
        <Image className="workflow-vehicle" src="/images/models/ferrari/458-italia/hero.jpg" width={480} height={260} sizes="(max-width: 760px) 90vw, 480px" alt="Ferrari 458 Italia" />
        <ResultRow label="Recorded" selected={selected}>Factory brakes · filter service on file</ResultRow>
        <ResultRow label="Needs attention" selected={selected}>Air filter due at 35,000 mi</ResultRow>
        <ResultRow label="Unknown" selected={selected}>Evidence gap · incomplete modification history</ResultRow>
        <small>Certification requires manufacturer review and approval.</small>
      </>;
    default:
      return <>
        <ResultRow label="Vehicle" selected={selected}>2014 Ferrari 458 Italia</ResultRow>
        <ResultRow label="Evidence" selected={selected}>Filter replaced at 30,400 mi</ResultRow>
        <ResultRow label="Next service" selected={selected}>Engine air filter · 35,000 mi</ResultRow>
        <button type="button" className="agent-action" aria-expanded={showPayload} onClick={() => setShowPayload(current => !current)}>View API response</button>
        {showPayload && <pre aria-label="Illustrative API response">{'{\n  "service": "Engine air filter",\n  "dueMileage": 35000,\n  "evidenceMileage": 30400\n}'}</pre>}
      </>;
  }
}

export function EnterpriseSolutions() {
  const [selected, setSelected] = useState(0);
  const [source, setSource] = useState(0);
  const workflow = workflows[selected];
  const evidence = workflow.evidence[source];

  return <div className="enterprise-integration">
    <p>Embed automotive intelligence into your existing systems, customer experiences and business workflows.</p>
    <div role="group" aria-label="Enterprise audiences" className="enterprise-audience-picker">
      {workflows.map(({ label }, index) => <button key={label} type="button" aria-pressed={index === selected}
        aria-controls="enterprise-integration-flow" onClick={() => { setSelected(index); setSource(0); }}>{label}</button>)}
    </div>
    <div id="enterprise-integration-flow" className="enterprise-evidence-workflow" role="group" aria-label={`${workflow.label} integration example`}>
      <div className="workflow-app">
        <header><strong>{workflow.app}</strong><small>Result inside your application</small></header>
        <div className="workflow-app-body">
          <h3>{workflow.result}</h3>
          <WorkflowResult key={selected} index={selected} selected={evidence.output} />
        </div>
      </div>
      <aside className="workflow-sources" aria-label="Evidence the agent used">
        <h3>What the agent used</h3>
        <div className="workflow-source-options" role="group" aria-label="Evidence sources">
          {workflow.evidence.map(({ source: name }, index) => <button key={name} type="button" aria-pressed={source === index}
            aria-controls="workflow-evidence-detail" onClick={() => setSource(index)}>{name}</button>)}
        </div>
        <p id="workflow-evidence-detail" aria-live="polite">{evidence.detail}<small>Supports {evidence.output.toLowerCase()}</small></p>
        <small>SupercarDash Agent · Scoped API access</small>
      </aside>
    </div>
    <p className="commerce-note">{workflow.value} Illustration using authorized data and example integrations.</p>
    <div className="home-actions">
      <a className="home-button home-primary" href="/developers/console" data-cta="enterprise_api_access">Get API access</a>
      <a className="home-button home-secondary" href="/developers/docs" data-cta="enterprise_documentation">View documentation</a>
    </div>
  </div>;
}
