"use client";

import type { VehicleResolution } from "@/modules/vehicle-resolution/domain/contracts";
import type { EnterpriseUsage } from "@/modules/enterprise/presentation/api-response";
import { EvidenceDetails } from "./showcase/EvidenceDetails";
import { FormEvent, useMemo, useState } from "react";
import { getPartnerExperience } from "@/modules/enterprise/domain/partner-experiences";
import { SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

type Reply = { data?: VehicleResolution; usage?: EnterpriseUsage; error?: {code: string; message: string} };

export function IntelligencePlayground({ partner }: { partner?: string }) {
  const experience = useMemo(() => getPartnerExperience(partner ?? "parts-retailers"), [partner]);
  const [apiKey, setApiKey] = useState("");
  const [vin, setVin] = useState<string>(SANDBOX_VEHICLE_FIXTURES[0].vin);
  const [result, setResult] = useState<Reply | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setResult(null);
    try {
      const response = await fetch("/api/v1/vehicles/resolve", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey.trim()}` },
        body: JSON.stringify({ mode: "VIN", vin }),
      });
      setResult(await response.json());
      setStatus(response.ok ? "done" : "error");
    } catch {
      setResult({ error: { code: "NETWORK_ERROR", message: "The request could not be completed." } });
      setStatus("error");
    }
  }

  return (
    <div className="developer-playground">
      <form className="developer-panel" onSubmit={submit}>
        <p className="developer-kicker">{experience.name}</p>
        <h2>Resolve a demonstration vehicle</h2>
        <label>Test API key<input type="password" autoComplete="off" value={apiKey} onChange={event => { setApiKey(event.target.value); setResult(null); setStatus("idle"); }} placeholder="scd_test…" required disabled={status === "loading"} /></label>
        <label>Demonstration VIN
          <select disabled={status === "loading"} value={vin} onChange={event => { setVin(event.target.value); setResult(null); setStatus("idle"); }}>
            {SANDBOX_VEHICLE_FIXTURES.map((fixture) => <option key={fixture.vin} value={fixture.vin}>{fixture.label} — {fixture.vin}</option>)}
          </select>
        </label>
        <button type="submit" disabled={status === "loading"}>{status === "loading" ? "Running…" : "Run vehicle resolution"}</button>
        <p className="developer-muted">The key stays in this browser component and is never stored. Test keys work only with documented fixtures and organization quotas.</p>
      </form>
      <section className="developer-panel developer-json" aria-live="polite">
        <div><p className="developer-kicker">Actual API response</p><span>{status === "done" ? "Complete" : status === "error" ? "Request failed" : status === "loading" ? "Running…" : "Waiting"}</span></div>
        {result?.data && <>
          <h3>{result.data.candidate ? [result.data.candidate.year, result.data.candidate.makeName, result.data.candidate.modelName].filter(Boolean).join(" ") : result.data.status.replaceAll("_"," ")}</h3>
          {result.data.candidates.length > 1 && <ul>{result.data.candidates.map(c => <li key={c.modelId}>{[c.makeName,c.modelName,c.variant].filter(Boolean).join(" ")}</li>)}</ul>}
          {result.data.unresolvedAttributes.length > 0 && <p>Still needed: {result.data.unresolvedAttributes.join(", ")}</p>}
          <EvidenceDetails title="Resolution evidence" rows={result.data.evidence.map(item=>({label:item.provider,value:item.providerVersion+" · "+item.kind}))}/>
          {result.usage && <p>{result.usage.units} usage units · {result.usage.remaining ?? "Unspecified"} remaining</p>}
        </>}
        {result?.error && <p role="alert">{result.error.message} ({result.error.code})</p>}
        {result ? <details><summary>API response fields</summary><pre>{JSON.stringify(result,null,2)}</pre></details> : <p>{status === "loading" ? "Resolving the selected VIN…" : "Choose a fixture and run the request."}</p>}
      </section>
    </div>
  );
}
