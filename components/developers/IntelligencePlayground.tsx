"use client";

import { useRef, useState, type FormEvent } from "react";
import type { EnterpriseUsage } from "@/modules/enterprise/presentation/api-response";
import type { VehicleResolution } from "@/modules/vehicle-resolution/domain/contracts";
import type { IntelligenceEvaluation } from "@/modules/intelligence-orchestration/domain/contracts";
import { getPartnerExperience } from "@/modules/enterprise/domain/partner-experiences";
import { SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";
import { apiCapabilities, exampleInput, exampleResponse, illustrativeResults } from "./commerce/playground-examples";

type Data = Partial<VehicleResolution> & Partial<IntelligenceEvaluation> & { summary?: string; decisionState?: string; executionState?: string; questions?: string[]; evidenceReferences?: string[] };
type Reply = { requestId?: string; apiVersion?: string; data?: Data; evidence?: unknown[]; warnings?: string[]; unresolvedAttributes?: string[]; usage?: EnterpriseUsage; error?: { code: string; message: string } };
const format = (value: unknown) => JSON.stringify(value, null, 2);

export function IntelligencePlayground({ partner, sample }: { partner?: string; sample?: string }) {
  const initial = sample === "fitment" ? apiCapabilities.findIndex(item => item.id === "fitment") : 0;
  const experience = getPartnerExperience(partner ?? "parts-retailers");
  const [selected, select] = useState(initial);
  const [apiKey, setApiKey] = useState("");
  const [vin, setVin] = useState<string>(SANDBOX_VEHICLE_FIXTURES[0].vin);
  const [input, setInput] = useState(() => format(exampleInput(apiCapabilities[initial].id, SANDBOX_VEHICLE_FIXTURES[0].vin)));
  const [result, setResult] = useState<Reply>();
  const [sandboxResult, setSandboxResult] = useState<(typeof illustrativeResults)[keyof typeof illustrativeResults]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const lastEnquiry = useRef<{ body: string; id: string }>(null);
  const capability = apiCapabilities[selected];
  const fetching = useRef(false);
  const output = result ?? sandboxResult;
  const preview = exampleResponse(capability.id, vin);

  function reset() {
    setResult(undefined);
    setSandboxResult(undefined);
    setError("");
    setCopied("");
  }

  function selectCapability(index: number) {
    select(index);
    setInput(format(exampleInput(apiCapabilities[index].id, vin)));
    reset();
  }

  async function copy(label: string, value: string) {
    try { await navigator.clipboard.writeText(value); setCopied(`${label} copied.`); }
    catch { setCopied("Copy unavailable. Select and copy the text manually."); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (fetching.current) return;
    reset();
    if (capability.id === "modified" || capability.id === "repair") {
      setSandboxResult(illustrativeResults[capability.id]);
      return;
    }
    const endpoint = capability.endpoint;
    const key = apiKey.trim();
    if (!endpoint || !key) { setError("Enter a credential with the listed scope."); return; }
    let raw: unknown;
    try { raw = JSON.parse(input); } catch { setError("Request parameters must be valid JSON."); return; }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) { setError("Request parameters must be a JSON object."); return; }
    const body = JSON.stringify(raw);
    const requestHeaders: Record<string, string> = { "Content-Type": "application/json", Authorization: `Bearer ${key}` };
    if (capability.id === "sourcing") {
      if (!lastEnquiry.current || lastEnquiry.current.body !== body) lastEnquiry.current = { body, id: crypto.randomUUID() };
      requestHeaders["Idempotency-Key"] = lastEnquiry.current.id;
    }
    fetching.current = true;
    setBusy(true);
    try {
      const response = await fetch(endpoint, { method: "POST", headers: requestHeaders, body, cache: "no-store" });
      setResult(await response.json());
    } catch {
      setError("The API request could not be completed.");
    } finally {
      fetching.current = false;
      setBusy(false);
    }
  }

  const resolved = result?.data?.candidate ?? result?.data?.vehicle;
  const missing = [...new Set([...(result?.unresolvedAttributes ?? []), ...(result?.data?.fitment?.unresolvedAttributes ?? []), ...(result?.data?.questions ?? [])])];
  const referenceRows = [...(result?.evidence ?? []), ...(result?.data?.evidenceReferences ?? [])];
  const status = result?.data?.fitment?.status ?? result?.data?.decisionState ?? result?.data?.status ?? result?.data?.disposition ?? result?.data?.executionState;

  return (
    <div>
      <nav aria-label="Quickstart examples" className="commerce-workbench-actions">
        {apiCapabilities.filter(({ id }) => ["resolve", "maintenance", "fitment", "service"].includes(id)).map(({ label, id }) => (
          <button key={id} type="button" className={capability.id === id ? "home-button home-primary" : "home-button home-secondary"} aria-pressed={capability.id === id} disabled={busy} onClick={() => selectCapability(apiCapabilities.findIndex((item) => item.id === id))}>{label}</button>
        ))}
      </nav>
      <div className="developer-playground commerce-api-workbench">
      <form className="developer-panel" onSubmit={submit}>
        <p className="developer-kicker">{partner ? experience.name : "Request"}</p>
        <label>API capability
          <select value={selected} disabled={busy} onChange={(event) => selectCapability(Number(event.target.value))}>
            {apiCapabilities.map(({ label, id }, index) => <option key={id} value={index}>{label}</option>)}
          </select>
        </label>
        <p className="developer-muted">{capability.inquiry}</p>
        {capability.endpoint ? <>
          <p className="developer-muted"><code>POST {capability.endpoint}</code> · <code>{capability.scope}</code></p>
          <label>API key<input type="password" autoComplete="off" value={apiKey} onChange={(event) => { setApiKey(event.target.value); lastEnquiry.current = null; reset(); }} placeholder="scd_test…" required disabled={busy} /></label>
          {capability.id !== "sourcing" && <label>Vehicle fixture
            <select disabled={busy} value={vin} onChange={(event) => {
              setVin(event.target.value); setInput(format(exampleInput(capability.id, event.target.value))); reset();
            }}>
              {SANDBOX_VEHICLE_FIXTURES.map((fixture) => <option key={fixture.vin} value={fixture.vin}>{fixture.label} — {fixture.vin}</option>)}
            </select>
          </label>}
          <label>Request parameters<textarea spellCheck={false} rows={8} value={input} onChange={(event) => { setInput(event.target.value); reset(); }} disabled={busy} /></label>
          <p className="developer-muted">{capability.id === "sourcing" ? "Paste the dataset revision ID issued with your parts inquiry key." : "Edit the request to supply documented model or vehicle fields."} Keys stay in memory and scoped requests use your existing quota.</p>
        </> : <>
          <p className="developer-muted">Illustrative sandbox scenario · runs locally with fixed inputs.</p>
          <pre tabIndex={0}>{input}</pre>
        </>}
        <div className="commerce-workbench-actions">
          <button type="submit" disabled={busy}>{busy ? "Running…" : capability.endpoint ? "Execute request" : "Run sandbox example"}</button>
          <button type="button" onClick={() => void copy(capability.endpoint ? "Request" : "Scenario", input)}>{capability.endpoint ? "Copy request" : "Copy scenario"}</button>
        </div>
        <p role="status" className="developer-muted">{copied}</p>
      </form>
      <section className="developer-panel commerce-api-output" aria-live="polite">
        <p className="developer-kicker">{capability.endpoint ? "API response" : "Illustrative sandbox output"}</p>
        {busy && <p role="status">Running the authenticated request…</p>}
        {error && <p role="alert">{error}</p>}
        {result?.error && <p role="alert">{result.error.message} ({result.error.code})</p>}
        {result?.data && <>
          <h3>{result.data.summary ?? (resolved ? [resolved.year, resolved.makeName, resolved.modelName].filter(Boolean).join(" ") : "Request complete")}</h3>
          {status && <p>Decision · {status.replaceAll("_", " ")}</p>}
          {result.data.recommendations?.slice(0, 6).map((item, index) => <p key={index}>{item.title}</p>)}
          {missing.length > 0 && <p>Still needed · {missing.join(", ")}</p>}
          {referenceRows.length > 0 && <details><summary>Evidence references</summary><pre>{format(referenceRows)}</pre></details>}
          {result.warnings?.length ? <p>{result.warnings.join(" · ")}</p> : null}
        </>}
        {sandboxResult && <h3>{sandboxResult.finding}</h3>}
        {result?.requestId && <p className="developer-muted">Request {result.requestId} · API {result.apiVersion}</p>}
        {result?.usage && <p className="developer-muted">{result.usage.units} usage units · {result.usage.remaining ?? "Unspecified"} remaining</p>}
        {!output && !busy && !error && preview && <>
          <h3>{capability.endpoint ? "Expected sandbox response excerpt" : "Illustrative workflow output"}</h3>
          <p className="developer-muted">{capability.endpoint ? "Sample output uses a documented fixture. Authenticated responses depend on permissions, coverage, and qualification." : "Local example only. This scenario does not call the API."}</p>
          <pre tabIndex={0}>{format(preview)}</pre>
        </>}
        {output ? <>
          <button type="button" onClick={() => void copy("Response", format(output))}>Copy response</button>
          <pre tabIndex={0}>{format(output)}</pre>
        </> : !busy && !error && !preview && <p>Choose an example and execute it to inspect the result.</p>}
        <nav className="commerce-workbench-actions" aria-label="API credentials">
          <a href="/developers/console" data-cta="quickstart_api_access">Get API access</a><a href="/developers/console?workflow=service-shop">Service test keys</a><a href="/developers/docs" data-cta="quickstart_docs">View documentation</a>
        </nav>
      </section>
      </div>
    </div>
  );
}
