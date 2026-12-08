"use client";

import { FormEvent, useState } from "react";
import { compareIntelligenceEvaluation, createEvaluationSummary } from "@/modules/intelligence-orchestration/domain/comparison";
import type { IntelligenceEvaluation, IntelligenceProduct } from "@/modules/intelligence-orchestration/domain/contracts";
import { SANDBOX_PART_ID, SANDBOX_VEHICLE_FIXTURES } from "@/modules/enterprise/domain/sandbox-policy";

type ApiEnvelope = { data?: IntelligenceEvaluation; error?: { code: string; message: string }; requestId?: string; usage?: unknown };

export function EvaluationWorkbench() {
  const [apiKey, setApiKey] = useState("");
  const [product, setProduct] = useState<IntelligenceProduct>("SERVICE");
  const [vin, setVin] = useState<string>(SANDBOX_VEHICLE_FIXTURES[0].vin);
  const [mileage, setMileage] = useState("20000");
  const [partId, setPartId] = useState(SANDBOX_PART_ID);
  const [baselineCodes, setBaselineCodes] = useState("MAINTENANCE_DUE");
  const [envelope, setEnvelope] = useState<ApiEnvelope | null>(null);
  const [loading, setLoading] = useState(false);
  const evaluation = envelope?.data;
  const baseline = { label: "Customer baseline", codes: splitCodes(baselineCodes), evidenceIds: [] };
  const comparison = evaluation ? compareIntelligenceEvaluation(evaluation, baseline) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    const body: Record<string, unknown> = { product, vehicle: { mode: "VIN", vin } };
    if (product === "SERVICE") body.mileage = Number(mileage);
    if (product === "PARTS") body.partId = partId;
    if (product === "MECHANIC") body.symptoms = [{ code: "CUSTOMER_REPORTED", description: "Customer-reported symptom requiring verified inspection knowledge.", reportedBy: "OWNER", observedAt: null, mileage: mileage ? Number(mileage) : null }];
    try {
      const response = await fetch("/api/v1/intelligence/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${apiKey.trim()}` },
        body: JSON.stringify(body),
      });
      setEnvelope(await response.json());
    } catch {
      setEnvelope({ error: { code: "NETWORK_ERROR", message: "The evaluation request could not be completed." } });
    } finally { setLoading(false); }
  }

  function downloadSummary() {
    if (!evaluation) return;
    const blob = new Blob([JSON.stringify(createEvaluationSummary(evaluation, baseline), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `supercardash-${evaluation.product.toLowerCase()}-evaluation.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="developer-playground">
      <form className="developer-panel" onSubmit={submit}>
        <label>Test API key<input type="password" autoComplete="off" value={apiKey} onChange={(event) => setApiKey(event.target.value)} required /></label>
        <label>Intelligence product<select value={product} onChange={(event) => setProduct(event.target.value as IntelligenceProduct)}><option value="SERVICE">Service intelligence</option><option value="MECHANIC">Mechanic intelligence</option><option value="PARTS">Parts & fitment</option></select></label>
        <label>Demonstration vehicle<select value={vin} onChange={(event) => setVin(event.target.value)}>{SANDBOX_VEHICLE_FIXTURES.map((fixture) => <option key={fixture.vin} value={fixture.vin}>{fixture.label}</option>)}</select></label>
        {product !== "PARTS" && <label>Mileage<input inputMode="numeric" value={mileage} onChange={(event) => setMileage(event.target.value)} /></label>}
        {product === "PARTS" && <label>Catalog part UUID<input value={partId} onChange={(event) => setPartId(event.target.value)} required /></label>}
        <label>Existing-system expected codes<input value={baselineCodes} onChange={(event) => setBaselineCodes(event.target.value)} placeholder="CODE_ONE, CODE_TWO" /></label>
        <button disabled={loading}>{loading ? "Evaluating…" : "Run comparison"}</button>
      </form>
      <section className="developer-panel developer-json">
        <div><p className="developer-kicker">Side-by-side result</p>{evaluation && <button type="button" onClick={downloadSummary}>Download summary</button>}</div>
        {comparison && <div className="developer-comparison"><span>Matched: {comparison.matchedCodes.length}</span><span>Missing: {comparison.missingCodes.length}</span><span>Additional: {comparison.additionalCodes.length}</span></div>}
        <pre>{envelope ? JSON.stringify(envelope, null, 2) : "Run an evaluation to compare deterministic codes and download an internal-review summary."}</pre>
      </section>
    </div>
  );
}

function splitCodes(value: string) {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}
