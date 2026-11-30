"use client";

import { useState } from "react";
import type { PartnerImportPreview } from "@/modules/demand-recovery/domain/partner-import";
import type { RecoveryCasePreview } from "@/modules/demand-recovery/domain/recovery-case-planner";

export function PartnerImportPreview({ organizationId }: { organizationId: string }) {
  const [result, setResult] = useState<(PartnerImportPreview & { cases: RecoveryCasePreview[] }) | { error: string } | null>(null);
  const [loading, setLoading] = useState(false);

  async function preview(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const response = await fetch("/api/account/enterprise-import-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...parsed, organizationId }) });
      setResult(await response.json());
    } catch { setResult({ error: "Select a valid JSON import file." }); }
    finally { setLoading(false); }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(buildImportTemplate(), null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "supercardash-partner-import-template.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  return <article className="developer-card developer-import-preview">
    <h3>Partner data dry run</h3>
    <p className="developer-muted">Validate up to 100 records before integration. Previewing does not store records or run actions.</p>
    <button type="button" onClick={downloadTemplate}>Download template</button>
    <label>JSON import file<input type="file" accept="application/json,.json" disabled={loading} onChange={(event) => void preview(event.target.files?.[0])} /></label>
    {result && "cases" in result && result.cases.length > 0 && <div className="developer-case-reviews">{result.cases.map((item) => <section key={item.requestReference}>
      <strong>{item.requestReference}</strong><span>{item.status.toLowerCase().replaceAll("_", " ")}</span>
      <p>{item.reasons[0]}</p>
      {item.questions[0] && <p><b>Clarification:</b> {item.questions[0]}</p>}
      {item.proposedAction && <p className="developer-warning">Proposed: prepare a {item.proposedAction.quantity}-item draft quote. Human approval required; execution is blocked.</p>}
    </section>)}</div>}
    {result && <details><summary>Technical preview</summary><pre>{JSON.stringify(result, null, 2)}</pre></details>}
  </article>;
}

function buildImportTemplate() {
  const timestamp = new Date().toISOString();
  return { version: "1.0.0", records: [
    { kind: "UNRESOLVED_REQUEST", externalId: "request-001", requestText: "Customer needs replacement filters; current intake configuration is unknown.", vin: "ZFFEW59A080159742", make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed", objective: "Prepare a reviewable quote" },
    { kind: "APPLICATION", externalId: "application-001", productReference: "partner-product-001", make: "Ferrari", model: "F430", yearStart: 2008, yearEnd: 2008, requiredConfiguration: "Factory airbox installed", evidenceReference: "partner-reviewed-application-001" },
    { kind: "INVENTORY", externalId: "inventory-001", productReference: "partner-product-001", availableQuantity: 2, deliveryDays: 3, checkedAt: timestamp },
    { kind: "OUTCOME", externalId: "outcome-001", requestReference: "request-001", outcome: "UNRESOLVED", occurredAt: timestamp },
  ] };
}
