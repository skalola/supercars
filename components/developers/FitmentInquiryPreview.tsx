"use client";

import Link from "next/link";
import { EvidenceDetails } from "./showcase/EvidenceDetails";
import { useState } from "react";
import examples from "@/examples/parts-pilot/fitment-preview.json";

function requestExample(message: string) {
  return [
    "// Node.js on your server. Use a test key and its sample catalog revision.",
    "// Save the key for this inquiry and reuse it on retry.",
    "const inquiryKey = crypto.randomUUID();",
    'const response = await fetch("https://supercardash.com/api/v1/parts/enquiries", {',
    '  method: "POST",',
    '  headers: {',
    '    Authorization: "Bearer " + process.env.SUPERCARDASH_API_KEY,',
    '    "Idempotency-Key": inquiryKey,',
    '    "Content-Type": "application/json",',
    '  },',
    '  body: JSON.stringify({',
    '    datasetRevisionId: process.env.SUPERCARDASH_DATASET_REVISION,',
    '    solutionVersion: "1.0",',
    '    message: ' + JSON.stringify(message) + ',',
    '  }),',
    '});',
    'console.log(response.status, await response.json());',
  ].join("\n");
}

export function FitmentInquiryPreview() {
  const [sample, setSample] = useState(examples[0]);
  const request = requestExample(sample.message);
  return (
    <section id="fitment-inquiry" className="developer-section developer-panel fitment-preview" aria-labelledby="fitment-preview-title">
      <p className="developer-kicker">Reseller sandbox</p>
      <h2 id="fitment-preview-title">Test a fitment inquiry</h2>
      <p>Explore three recorded API responses from a synthetic Ferrari catalog.</p>
      <div className="developer-context-toggle" role="group" aria-label="Sample inquiries">
        {examples.map(item => (
          <button type="button" key={item.label} className={item === sample ? "is-active" : ""}
            aria-pressed={item === sample} onClick={() => setSample(item)}>{item.label}</button>
        ))}
      </div>
      <div aria-live="polite">
        <h3>{sample.message}</h3>
        <p>{sample.response.summary}</p>
      </div>
      <Link href={`/developers/assistant?example=${sample.id}`}>Try this inquiry in the playground →</Link>
      <EvidenceDetails title="Fitment evidence" rows={[{label:"Catalog",value:"Synthetic Ferrari parts pilot"},{label:"Application records",value:sample.response.evidenceReferences.join(", ")},{label:"Result basis",value:"Recorded API response for the vehicle and equipment in this inquiry. Interchange requires its own documented application."}]} />
      <details>
        <summary>API response fields</summary>
        <pre><code>{JSON.stringify(sample.response, null, 2)}</code></pre>
      </details>
      <details key={sample.label}>
        <summary>Server request</summary>
        <pre tabIndex={0}><code>{request}</code></pre>
        <CopyRequest request={request} />
      </details>
    </section>
  );
}

function CopyRequest({ request }: { request: string }) {
  const [status, setStatus] = useState("");
  return (
    <>
      <button className="developer-primary" type="button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(request);
          setStatus("Copied");
        } catch {
          setStatus("Select the request above and copy it.");
        }
      }}>Copy request</button>
      <span role="status">{status}</span>
    </>
  );
}
