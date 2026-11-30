"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function EnquiryPilotKey({ initiallyActive }: { initiallyActive: boolean }) {
  const router = useRouter();
  const [active, setActive] = useState(initiallyActive);
  const [issued, setIssued] = useState<{ credential: string; datasetRevisionId: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function mutate(action: "issue-ferrari" | "revoke") {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/account/enterprise-enquiry-pilot-key", { method: "POST", body: action });
      const result = await response.json();
      if (!response.ok) {
        if (result.error === "PILOT_KEY_ALREADY_ACTIVE") setActive(true);
        throw new Error("Could not update the pilot key.");
      }
      setActive(action === "issue-ferrari");
      setIssued(action === "issue-ferrari" ? result : null);
      if (action === "revoke") setNotice("Pilot key revoked.");
      router.refresh();
    } catch {
      setNotice("Could not confirm the key update. Refresh the Console to check its status.");
    } finally { setBusy(false); }
  }

  return <div className="developer-panel">
    <h3>Parts pilot test key</h3>
    <p className="developer-muted">New keys are scoped to the synthetic Ferrari demo and expire in seven days.</p>
    <button type="button" disabled={busy} onClick={() => void mutate(active ? "revoke" : "issue-ferrari")}>{active ? "Revoke test key" : "Create test key"}</button>
    {notice && <p role="status">{notice}</p>}
    {issued && <>
      <p role="status">Copy the key now. It is shown once.</p>
      <label>Test key<input readOnly value={issued.credential} autoComplete="off" spellCheck={false} /></label>
      <label>Sample dataset revision<input readOnly value={issued.datasetRevisionId} /></label>
    </>}
  </div>;
}
