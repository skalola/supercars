"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

type Organization = {
  id: string;
  name: string;
  enquiryDatasetRevisions: { id: string; name: string; classification: string }[];
  enquiryConversations: { id: string; title: string }[];
};
type Result = {
  runId: string;
  conversationId: string;
  executionState: string;
  decisionState: string | null;
  summary: string | null;
  component: string | null;
  productReference: string | null;
  questions: string[];
  reasons: string[];
  evidenceReferences: string[];
};
type Conversation = {
  id: string;
  title: string;
  vehicle: { mode: "VIN"; vin: string } | { mode: "MODEL"; make: string; model: string; year?: number; variant?: string };
  datasetRevision: { id: string; name: string; classification: string };
  turns: { message: string; result: Result }[];
};

const endpoint = "/api/account/enterprise-parts-enquiries";

export function EnquiryAssistant({ organizations }: { organizations: Organization[] }) {
  const [organizationId, setOrganizationId] = useState(organizations[0].id);
  const organization = organizations.find(({ id }) => id === organizationId)!;
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [opened, setOpened] = useState<Record<string, { id: string; title: string }[]>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [vehicleMode, setVehicleMode] = useState("MODEL");
  const pending = useRef<{ payload: string; key: string } | null>(null);
  const last = conversation?.turns.at(-1)?.result;

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const id = query.get("conversationId");
    const org = query.get("organizationId");
    if (!id || !org || !organizations.some(({ id }) => id === org)) return;
    const controller = new AbortController();
    fetchConversation(org, id, controller.signal).then((saved) => {
      setOrganizationId(org);
      setConversation(saved);
    }).catch(() => { if (!controller.signal.aborted) setError("Could not reopen the saved conversation."); });
    return () => controller.abort();
  }, [organizations]);

  async function open(id: string) {
    setBusy(true);
    setError("");
    try {
      setConversation(await fetchConversation(organizationId, id));
      setMessage("");
      updateAddress(organizationId, id);
    } catch {
      setError("Could not open the saved conversation.");
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    const fields = new FormData(event.currentTarget);
    const payload = JSON.stringify(last && conversation
      ? { message, conversationId: conversation.id, replyToRunId: last.runId }
      : { message, datasetRevisionId: fields.get("dataset"), vehicle: vehicleMode === "VIN"
        ? { mode: "VIN", vin: fields.get("vin") }
        : { mode: "MODEL", make: fields.get("make"), model: fields.get("model"), year: fields.get("year") ? Number(fields.get("year")) : undefined } });
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`${endpoint}?${new URLSearchParams({ organizationId })}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.key },
        body: payload,
      });
      const result = await response.json();
      if (!response.ok) {
        const label = typeof result.error === "string" ? result.error.toLowerCase().replaceAll("_", " ") : "request failed";
        setError(`Could not complete the enquiry (${label}).${result.retryAt ? ` Try again after ${new Date(result.retryAt).toLocaleTimeString()}.` : ""}`);
        if (response.status < 500) pending.current = null;
        return;
      }
      const saved = await fetchConversation(organizationId, result.conversationId);
      updateAddress(organizationId, saved.id);
      setConversation(saved);
      setOpened((recent) => ({ ...recent, [organizationId]: [{ id: saved.id, title: saved.title }, ...(recent[organizationId] ?? []).filter((entry) => entry.id !== saved.id)].slice(0, 20) }));
      setMessage("");
      pending.current = null;
    } catch {
      setError("The request could not be confirmed. Submit the same message to recover it.");
    } finally { setBusy(false); }
  }

  function reset() {
    setConversation(null);
    setMessage("");
    setError("");
    pending.current = null;
    updateAddress();
  }

  return (
    <div className="developer-assistant">
      <aside className="developer-card">
        <label>Workspace<select disabled={busy} value={organizationId} onChange={(event) => { setOrganizationId(event.target.value); reset(); }}>{organizations.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
        <details open>
          <summary>Recent conversations</summary>
          <ul>{[...(opened[organizationId] ?? []), ...organization.enquiryConversations.filter((entry) => !opened[organizationId]?.some(({ id }) => id === entry.id))].slice(0, 20).map(({ id, title }) => <li key={id}><button type="button" disabled={busy} onClick={() => void open(id)}>{title}</button></li>)}</ul>
        </details>
        <button type="button" disabled={busy} onClick={reset}>New conversation</button>
      </aside>
      <section className="developer-panel">
        {conversation && <p className="developer-muted">{conversation.datasetRevision.classification === "SAMPLE" ? "Live sample" : "Private customer data"} · {conversation.datasetRevision.name}</p>}
        {conversation?.turns.map(({ message, result }) => (
          <article className="developer-card" key={result.runId}>
            <p>{message}</p>
            <strong>{result.decisionState?.toLowerCase().replaceAll("_", " ") ?? result.executionState.toLowerCase().replaceAll("_", " ")}</strong>
            {result.summary && <p>{result.summary}</p>}
            {result.productReference && <p>Part {result.productReference}</p>}
            {[...result.reasons, ...result.questions].map((text, index) => <p key={index}>{text}</p>)}
            {result.evidenceReferences.length > 0 && <details><summary>View evidence</summary><ul>{result.evidenceReferences.map((reference) => <li key={reference}>{reference}</li>)}</ul></details>}
          </article>
        ))}
        {error && <p role="alert">{error}</p>}
        {conversation && last?.executionState === "COMPLETED" && <details>
          <summary>Use this in your application</summary>
          <p className="developer-muted">POST /api/v1/parts/enquiries. Send your API key and a new Idempotency-Key with the request.</p>
          <pre className="developer-api-example">{JSON.stringify({ datasetRevisionId: conversation.datasetRevision.id, message: conversation.turns[0]?.message, vehicle: conversation.vehicle }, null, 2)}</pre>
        </details>}
        {(!last || last.decisionState === "NEEDS_CLARIFICATION") && <form onSubmit={submit}>
          {!conversation && <>
            <label>Dataset<select name="dataset" required defaultValue=""><option value="" disabled>Select a saved revision</option>{organization.enquiryDatasetRevisions.map(({ id, name, classification }) => <option key={id} value={id}>{name} ({classification === "SAMPLE" ? "sample" : "private"})</option>)}</select></label>
            {!organization.enquiryDatasetRevisions.length && <p className="developer-muted">This workspace has no saved dataset revisions yet.</p>}
            {organization.enquiryDatasetRevisions.some(({ classification }) => classification === "SAMPLE") && <p className="developer-muted">To try the sample, select the Civic dataset and ask for an engine air filter for a 2020 Honda Civic.</p>}
            <label>Vehicle lookup<select value={vehicleMode} onChange={(event) => setVehicleMode(event.target.value)}><option value="MODEL">Make and model</option><option value="VIN">VIN</option></select></label>
            {vehicleMode === "VIN" ? <label>VIN<input name="vin" required minLength={17} maxLength={17} /></label>
              : <div className="developer-vehicle-fields"><label>Make<input name="make" required maxLength={100} /></label><label>Model<input name="model" required maxLength={140} /></label><label>Year<input name="year" type="number" min={1886} max={2200} /></label></div>}
          </>}
          <label>{conversation ? "Your clarification" : "Ask about a part"}<textarea value={message} required maxLength={conversation ? 500 : 1000} onChange={(event) => setMessage(event.target.value)} /></label>
          <button disabled={busy || !message.trim()} type="submit">{busy ? "Analyzing…" : "Submit"}</button>
        </form>}
      </section>
    </div>
  );
}

async function fetchConversation(organizationId: string, id: string, signal?: AbortSignal): Promise<Conversation> {
  const response = await fetch(`${endpoint}?${new URLSearchParams({ organizationId, conversationId: id })}`, { signal });
  if (!response.ok) throw new Error("Conversation unavailable");
  return response.json();
}

function updateAddress(organizationId?: string, conversationId?: string) {
  const url = new URL(window.location.href);
  url.search = organizationId && conversationId ? new URLSearchParams({ organizationId, conversationId }).toString() : "";
  window.history.replaceState(null, "", url);
}
