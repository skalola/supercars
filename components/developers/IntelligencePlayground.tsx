"use client";

import { FormEvent, useMemo, useState } from "react";
import { getPartnerExperience } from "@/modules/enterprise/domain/partner-experiences";
import { SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

export function IntelligencePlayground({ partner }: { partner?: string }) {
  const experience = useMemo(() => getPartnerExperience(partner), [partner]);
  const [apiKey, setApiKey] = useState("");
  const [vin, setVin] = useState<string>(SANDBOX_VEHICLE_FIXTURES[0].vin);
  const [result, setResult] = useState<unknown>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "done">("idle");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("loading");
    try {
      const response = await fetch("/api/v1/vehicles/resolve", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey.trim()}` },
        body: JSON.stringify({ mode: "VIN", vin }),
      });
      setResult(await response.json());
    } catch {
      setResult({ error: { code: "NETWORK_ERROR", message: "The request could not be completed." } });
    } finally {
      setStatus("done");
    }
  }

  return (
    <div className="developer-playground">
      <form className="developer-panel" onSubmit={submit}>
        <p className="developer-kicker">{experience.name}</p>
        <h2>Resolve a demonstration vehicle</h2>
        <label>Test API key<input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="scd_test…" required /></label>
        <label>Demonstration VIN
          <select value={vin} onChange={(event) => setVin(event.target.value)}>
            {SANDBOX_VEHICLE_FIXTURES.map((fixture) => <option key={fixture.vin} value={fixture.vin}>{fixture.label} — {fixture.vin}</option>)}
          </select>
        </label>
        <button type="submit" disabled={status === "loading"}>{status === "loading" ? "Running…" : "Run vehicle resolution"}</button>
        <p className="developer-muted">The key stays in this browser component and is never stored. Test keys work only with documented fixtures and organization quotas.</p>
      </form>
      <section className="developer-panel developer-json" aria-live="polite">
        <div><p className="developer-kicker">Actual API response</p><span>{status === "done" ? "Complete" : "Waiting"}</span></div>
        <pre>{result ? JSON.stringify(result, null, 2) : "Run a request to inspect evidence, unknowns, latency metadata, and usage."}</pre>
      </section>
    </div>
  );
}
