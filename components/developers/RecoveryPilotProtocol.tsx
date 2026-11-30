"use client";

import { useState } from "react";

type Protocol = { id: string; name: string; productFamily: string; eligibilityDefinition: string; assignmentMethod: string; minimumCompletedOutcomes: number; startsAt: string; endsAt: string; status: string };

export function RecoveryPilotProtocol({ organizationId, canManage, initialProtocol }: { organizationId: string; canManage: boolean; initialProtocol: Protocol | null }) {
  const defaults = initialProtocol ?? defaultProtocol();
  const [protocol, setProtocol] = useState<Protocol | null>(initialProtocol);
  const [form, setForm] = useState(defaults);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(action: "SAVE_DRAFT" | "MARK_READY" | "CLOSE") {
    setLoading(true);
    setMessage(null);
    try {
      const response = await fetch("/api/account/enterprise-recovery-pilot", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, action, ...form }) });
      const data = await response.json() as { protocol?: Omit<Protocol, "startsAt" | "endsAt"> & { startsAt: string; endsAt: string }; error?: string };
      if (!response.ok || !data.protocol) setMessage(data.error ?? "Pilot protocol could not be saved.");
      else {
        const next = { ...data.protocol, startsAt: data.protocol.startsAt.slice(0, 10), endsAt: data.protocol.endsAt.slice(0, 10) };
        setProtocol(next);
        setForm(next);
        setMessage(`Pilot protocol ${next.status.toLowerCase()}. Billing and external execution remain unchanged.`);
      }
    } finally { setLoading(false); }
  }

  const editable = canManage && (!protocol || protocol.status === "DRAFT");
  return <article className="developer-card developer-pilot-protocol">
    <h3>Recovery pilot protocol</h3>
    <p className="developer-muted">Govern cohort scope before interpreting results. This does not activate billing, credentials, or external execution.</p>
    {editable && <>
      <label>Pilot name<input value={form.name} maxLength={120} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
      <label>Product family<input value={form.productFamily} maxLength={160} onChange={(event) => setForm({ ...form, productFamily: event.target.value })} /></label>
      <label>Eligibility definition<textarea value={form.eligibilityDefinition} maxLength={1000} onChange={(event) => setForm({ ...form, eligibilityDefinition: event.target.value })} /></label>
      <label>Starts<input type="date" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
      <label>Ends<input type="date" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
      <label>Minimum completed outcomes per cohort<input type="number" min={30} max={10000} value={form.minimumCompletedOutcomes} onChange={(event) => setForm({ ...form, minimumCompletedOutcomes: Number(event.target.value) })} /></label>
      <p className="developer-case-actions"><button type="button" disabled={loading} onClick={() => void submit("SAVE_DRAFT")}>Save draft</button><button type="button" disabled={loading} onClick={() => void submit("MARK_READY")}>Mark ready</button></p>
    </>}
    {protocol && !editable && <p><strong>{protocol.name}</strong><br /><span className="developer-muted">{protocol.productFamily} · {protocol.assignmentMethod.toLowerCase().replaceAll("_", " ")} · minimum {protocol.minimumCompletedOutcomes} outcomes/cohort</span></p>}
    {protocol?.status === "READY" && canManage && <button type="button" disabled={loading} onClick={() => void submit("CLOSE")}>Close pilot</button>}
    {protocol && <p className="developer-warning">Status: {protocol.status.toLowerCase()}. Results remain partner-reported and non-causal.</p>}
    {!canManage && <p className="developer-muted">An organization owner, administrator, or approver must manage this protocol.</p>}
    {message && <p className="developer-warning">{message}</p>}
  </article>;
}

function defaultProtocol(): Protocol {
  const starts = new Date();
  const ends = new Date(starts.getTime() + 30 * 86_400_000);
  return { id: "", name: "Demand recovery pilot", productFamily: "", eligibilityDefinition: "", assignmentMethod: "PARTNER_ASSIGNED", minimumCompletedOutcomes: 30, startsAt: starts.toISOString().slice(0, 10), endsAt: ends.toISOString().slice(0, 10), status: "DRAFT" };
}
