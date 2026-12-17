"use client";

import { useState } from "react";
import { verifyServerConnection } from "@/app/developers/setup/verify-connection";
import { serverTestIdPattern, type QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";

export function VerifyServerConnection({ organizationId, workflow }: {
  organizationId: string; workflow: QuickstartWorkflow;
}) {
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const requestId = id.trim();

  async function verify() {
    if (!serverTestIdPattern.test(requestId) || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const receipt = await verifyServerConnection(organizationId, workflow, requestId);
      setMessage(receipt
        ? `Connection verified. SupercarDash accepted your sandbox request (HTTP ${receipt.status}) at ${receipt.occurredAt}.`
        : "No successful request found. Check the request ID, workspace key, and API response, then try again.");
    } catch {
      setMessage("Could not check the request. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="developer-connection-form" onSubmit={event => { event.preventDefault(); void verify(); }}>
    <label>Server request ID
      <input value={id} onChange={event => { setId(event.target.value); setMessage(""); }}
        placeholder="scd-connect-…" autoComplete="off" spellCheck={false} maxLength={48} disabled={busy} />
    </label>
    <button type="submit" disabled={busy || !serverTestIdPattern.test(requestId)}>
      {busy ? "Checking…" : "Verify server connection"}
    </button>
    {message && <p role="status">{message}</p>}
  </form>;
}
