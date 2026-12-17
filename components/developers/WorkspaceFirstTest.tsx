"use client";

import { useState } from "react";

import { verifyServerConnection } from "@/app/developers/setup/verify-connection";
import { VerifyServerConnection } from "./VerifyServerConnection";
import { workspaceConnectionRoutes, serverTestPrefix, type QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";
import { SANDBOX_PART_ID } from "@/modules/enterprise/domain/sandbox-policy";

const vehicle = { mode: "MODEL", make: "Ferrari", model: "F430", year: 2008 };
const examples = {
  vehicle: {
    title: "Resolve a sample vehicle",
    description: "Resolve a 2008 Ferrari F430 by catalog identity and see which configuration fields remain unknown.",
    sample: vehicle,
    code: "RESOLVED",
    success: "Resolved the catalog vehicle. Its trim is still unknown.",
  },
  fitment: {
    title: "Check sample part fitment",
    description: "Check whether synthetic part SCD-DEMO-001 fits the sample 2008 Ferrari F430.",
    sample: { vehicle, partId: SANDBOX_PART_ID },
    code: "VERIFIED_COMPATIBLE",
    success: "The synthetic part is compatible with the sample vehicle.",
  },
  parts: {
    title: "Check the fitment intake",
    description: "Ask for front brake pads for a sample 2014 Ferrari 458 Italia. The sandbox should ask for the brake configuration before recommending parts.",
    sample: { solutionVersion: "1.0", message: "I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only." },
    code: "NEEDS_CLARIFICATION",
    success: "The inquiry requests clarification and returns no parts basket.",
  },
  service: {
    title: "Run the maintenance check",
    description: "Check scheduled maintenance on a sample 2008 Ferrari F430 at 32,000 miles.",
    sample: { product: "SERVICE", vehicle, mileage: 32000,
      serviceRecords: [{ mileage: 20000, description: "[Synthetic scheduled inspection]" }] },
    code: "MAINTENANCE_DUE",
    success: "Scheduled maintenance is due.",
  },
} as const;

type SampleOutput = {
  status?: string;
  candidate?: { makeSlug?: string; modelSlug?: string; year?: number };
  unresolvedAttributes?: string[];
  fitment?: { status?: string; part?: { partNumber?: string }; evidence?: unknown[] };
  executionState?: string;
  decisionState?: string;
  solution?: { basket?: unknown };
  codes?: string[];
};

function matchesSample(workflow: QuickstartWorkflow, data: SampleOutput | undefined) {
  if (!data) return false;
  const expected = examples[workflow].code;
  switch (workflow) {
    case "vehicle": return data.status === expected && data.candidate?.makeSlug === "ferrari"
      && data.candidate.modelSlug === "f430" && data.candidate.year === 2008 && data.unresolvedAttributes?.includes("variant");
    case "fitment": return data.fitment?.status === expected && data.fitment.part?.partNumber === "SCD-DEMO-001"
      && Boolean(data.fitment.evidence?.length);
    case "parts": return data.executionState === "COMPLETED" && data.decisionState === expected && !data.solution?.basket;
    case "service": return Array.isArray(data.codes) && data.codes.includes(expected);
  }
}

const explanations: Partial<Record<number, string>> = {
  401: "Check that your test key is current and was copied in full.",
  403: "Use the scoped sandbox key for this workflow.",
  422: "The sample vehicle could not be resolved. Share the request ID with support.",
  429: "The sandbox request limit was reached. Wait for the quota to reset.",
};

type Result = { message: string; requestId?: string; detail?: string };

export function WorkspaceFirstTest({ workflow, issuedKey, ready, datasetRevisionId, organizationId, expectedKeyId }: {
  expectedKeyId?: string;
  workflow: QuickstartWorkflow; issuedKey?: string; ready: boolean; datasetRevisionId?: string; organizationId: string;
}) {
  const { title, description, sample, code, success } = examples[workflow];
  const { path } = workspaceConnectionRoutes[workflow];
  const parts = workflow === "parts";
  const sampleReady = !parts || Boolean(datasetRevisionId);
  const body = parts ? { ...sample, datasetRevisionId } : sample;
  const command = [
    'curl --fail-with-body -X POST "${SCD_API_ORIGIN}' + path + '"',
    '  -H "Authorization: Bearer ${SCD_TEST_KEY}"',
    '  -H "X-Request-ID: ${SCD_CONNECTION_ID}"',
    ...(parts ? ['  -H "Idempotency-Key: ${SCD_INQUIRY_ID}"'] : []),
    "  -H 'Content-Type: application/json'",
    "  --data '" + JSON.stringify(body) + "'",
  ].join(" \\\n");
  const [savedKey, setSavedKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result>();
  const [copyStatus, setCopyStatus] = useState("");
  const testKey = issuedKey ?? savedKey.trim();
  const matchesKey = Boolean(expectedKeyId && testKey.startsWith(`scd_test.${expectedKeyId}.`));
  const [inquiryId, setInquiryId] = useState<string>();

  async function run() {
    if (busy || !sampleReady || !matchesKey || !expectedKeyId) return;
    setBusy(true);
    setResult(undefined);
    try {
      const testId = serverTestPrefix + crypto.randomUUID();
      const headers = new Headers({ "X-Request-ID": testId, Authorization: `Bearer ${testKey}`, "Content-Type": "application/json" });
      if (parts) {
        const key = inquiryId ?? crypto.randomUUID();
        setInquiryId(key);
        headers.set("Idempotency-Key", key);
      }
      const response = await fetch(path, {
        method: "POST",
        credentials: "omit",
        headers,
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null);
      const requestId = typeof payload?.requestId === "string" ? payload.requestId : undefined;
      if (!response.ok) {
        const errorCode = typeof payload?.error?.code === "string" ? ` · ${payload.error.code}` : "";
        setResult({ requestId, message: `Test failed (HTTP ${response.status}${errorCode}).`,
          detail: explanations[response.status] ?? "Try again or share the request ID with support." });
      } else if (response.status !== 202 && matchesSample(workflow, payload?.data)
        && requestId === testId && await verifyServerConnection(organizationId, workflow, testId, expectedKeyId)) {
        setResult({ requestId, message: `Test passed. ${success}`, detail: `HTTP ${response.status} · ${code}` });
      } else if (response.status === 202) {
        setResult({ requestId, message: "The inquiry is still running. Run the sample again to check its result." });
      } else {
        setResult({ requestId, message: "Unexpected response. The expected sample result or workspace receipt was missing.",
          detail: `HTTP ${response.status} · Expected ${code}` });
      }
    } catch {
      setResult({ message: "Could not reach the API. Check your connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  async function copyRequest() {
    try {
      await navigator.clipboard.writeText(command);
      setCopyStatus("Request copied.");
    } catch {
      setCopyStatus("Clipboard unavailable. Select and copy the request below.");
    }
  }

  return <div className="developer-first-test">
    <h3>{title}</h3>
    <p className="developer-muted">{description}</p>
    {ready && !sampleReady && <p className="developer-muted">Create a Ferrari sample key to load the sample dataset. Revoke the existing pilot key first.</p>}
    {ready && sampleReady ? <>
      {!issuedKey && <label>Existing test key
        <input type="password" autoComplete="off" spellCheck={false} value={savedKey} disabled={busy}
          onChange={event => { setSavedKey(event.target.value); setResult(undefined); }} />
      </label>}
      {testKey && !matchesKey && <p className="developer-muted">Use the active test key for this workspace and workflow.</p>}
      <button type="button" disabled={busy || !matchesKey} onClick={() => void run()}>
        {busy ? "Running test…" : "Run sample request"}
      </button>
    </> : !ready && <p className="developer-muted">Create a test key above to run the sample.</p>}
    {result && <div className="developer-test-result" role="status">
      <strong>{result.message}</strong>
      {result.detail && <div>{result.detail}</div>}
      {result.requestId && <div>Request ID <code>{result.requestId}</code></div>}
    </div>}
    {ready && sampleReady && expectedKeyId && <details className="developer-test-request">
      <summary>Run from your server</summary>
      <p className="developer-muted">Set <code>SCD_API_ORIGIN</code> to the API base URL and <code>SCD_TEST_KEY</code> in your server environment. Keep the key out of browser code and source control. {parts && <>Set <code>SCD_INQUIRY_ID</code> to a unique ID and reuse it if you retry the same inquiry.</>}</p>
      <p className="developer-muted">Set <code>SCD_CONNECTION_ID</code> to <code>{serverTestPrefix}</code> followed by a fresh UUID. Run the request, check the sample result, then paste the returned request ID below within 15 minutes. This checks API acceptance only.</p>
      <button type="button" onClick={() => void copyRequest()}>Copy cURL request</button>
      {copyStatus && <p role="status">{copyStatus}</p>}
      <pre className="developer-api-example" tabIndex={0} aria-label="cURL sample request"><code>{command}</code></pre>
      <VerifyServerConnection keyId={expectedKeyId} organizationId={organizationId} workflow={workflow} />
    </details>}
  </div>;
}
