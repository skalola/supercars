"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const keys = {
  parts: {
    title: "Parts pilot test key",
    help: "New keys are scoped to the synthetic Ferrari demo and expire in seven days.",
    endpoint: "/api/account/enterprise-enquiry-pilot-key",
    issueAction: "issue-ferrari",
  },
  service: {
    title: "Service Shop test key",
    help: "Test the Ferrari and Acura maintenance fixtures with up to five requests per hour. The key expires in seven days.",
    endpoint: "/api/account/service-shop-sandbox-key",
    issueAction: "issue",
  },
} as const;

export function EnquiryPilotKey({ initiallyActive, workflow = "parts" }: { initiallyActive: boolean; workflow?: keyof typeof keys }) {
  const router = useRouter();
  const { title, help, endpoint, issueAction } = keys[workflow];
  const [active, setActive] = useState(initiallyActive);
  const [issued, setIssued] = useState<{ credential: string; datasetRevisionId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function mutate(revoke: boolean) {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(endpoint, { method: "POST", body: revoke ? "revoke" : issueAction });
      const result = await response.json();
      if (!response.ok) {
        if (result.error === "PILOT_KEY_ALREADY_ACTIVE") setActive(true);
        throw new Error("Could not update the pilot key.");
      }
      setActive(!revoke);
      setIssued(revoke ? null : result);
      if (revoke) setNotice("Pilot key revoked.");
      // On first issuance in the Service Shop, show the secret before any refresh
      // that could move this form into the newly created workspace.
      if (revoke || workflow === "parts") router.refresh();
    } catch {
      setNotice("Could not confirm the key update. Refresh the Console to check its status.");
    } finally { setBusy(false); }
  }

  return <div className="developer-panel developer-sandbox-key">
    <h3>{title}</h3>
    <p className="developer-muted">{help}</p>
    <button type="button" disabled={busy} onClick={() => void mutate(active)}>{active ? "Revoke test key" : "Create test key"}</button>
    {notice && <p role="status">{notice}</p>}
    {issued && <>
      <p role="status">Copy the key now. It is shown once.</p>
      <label>Test key<input readOnly value={issued.credential} autoComplete="off" spellCheck={false} /></label>
      {issued.datasetRevisionId && <label>Sample dataset revision<input readOnly value={issued.datasetRevisionId} /></label>}
    </>}
  </div>;
}
