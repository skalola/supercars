"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceFirstTest } from "./WorkspaceFirstTest";
import type { QuickstartWorkflow } from "@/modules/enterprise/domain/workspace-connection";
import { WORKSPACE_QUICKSTART_KEYS } from "@/modules/enterprise/domain/workspace-offers";

const keys = {
  parts: {
    title: "Parts pilot test key",
    help: "New keys are scoped to the synthetic Ferrari demo and expire in seven days.",
    endpoint: "/api/account/enterprise-enquiry-pilot-key",
    issueAction: "issue-ferrari",
  },
  service: {
    title: WORKSPACE_QUICKSTART_KEYS.service.credentialName,
    help: "Test the Ferrari and Acura maintenance fixtures with up to five requests per hour. The key expires in seven days.",
    endpoint: "/api/account/service-shop-sandbox-key",
    issueAction: "issue",
  },
  vehicle: {
    title: WORKSPACE_QUICKSTART_KEYS.vehicle.credentialName,
    help: "Resolve Ferrari sandbox vehicles. Up to five requests per hour. The key expires in seven days.",
    endpoint: "/api/account/workspace-quickstart-key/vehicle",
    issueAction: "issue",
  },
  fitment: {
    title: WORKSPACE_QUICKSTART_KEYS.fitment.credentialName,
    help: "Check synthetic Ferrari part fitment. Up to five requests per hour. The key expires in seven days.",
    endpoint: "/api/account/workspace-quickstart-key/fitment",
    issueAction: "issue",
  },
} as const satisfies Record<QuickstartWorkflow, { title: string; help: string; endpoint: string; issueAction: string }>;

export function EnquiryPilotKey({ initiallyActive, workflow = "parts", guidedOrganizationId, datasetRevisionId, workspaceId, revokeOnly = false, expectedKeyId }: {
  workspaceId?: string; revokeOnly?: boolean; expectedKeyId?: string;
  initiallyActive: boolean; workflow?: QuickstartWorkflow; guidedOrganizationId?: string; datasetRevisionId?: string;
}) {
  const router = useRouter();
  const { title, help, endpoint, issueAction } = keys[workflow];
  const [active, setActive] = useState(initiallyActive);
  const [issued, setIssued] = useState<{ credential: string; keyId: string; datasetRevisionId?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function mutate(revoke: boolean) {
    if (busy || (revokeOnly && !revoke)) return;
    const id = guidedOrganizationId ?? workspaceId;
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: id ? { "X-Workspace-Id": id } : undefined, body: revoke ? "revoke" : issueAction });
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
      if (revoke || (workflow === "parts" && !guidedOrganizationId)) router.refresh();
    } catch {
      setNotice("Could not confirm the key update. Refresh the Console to check its status.");
    } finally { setBusy(false); }
  }

  if (revokeOnly && !active) return null;
  return <div className="developer-panel developer-sandbox-key">
    <h3>{title}</h3>
    <p className="developer-muted">{revokeOnly ? "This legacy key can only be revoked here. Create new service keys in the repair shop workspace." : help}</p>
    <button type="button" disabled={busy} onClick={() => void mutate(active)}>{active ? "Revoke test key" : "Create test key"}</button>
    {notice && <p role="status">{notice}</p>}
    {issued && <>
      <p role="status">Copy the key now. It is shown once.</p>
      <label>Test key<input readOnly value={issued.credential} autoComplete="off" spellCheck={false} /></label>
      {issued.datasetRevisionId && <label>Sample dataset revision<input readOnly value={issued.datasetRevisionId} /></label>}
    </>}
    {guidedOrganizationId && <WorkspaceFirstTest organizationId={guidedOrganizationId}
      workflow={workflow} datasetRevisionId={issued?.datasetRevisionId ?? datasetRevisionId}
      key={issued?.credential ? "issued" : active ? "existing" : "inactive"}
      expectedKeyId={issued?.keyId ?? expectedKeyId} issuedKey={issued?.credential} ready={active && !busy} /> }
  </div>;
}
