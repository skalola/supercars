"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { activateAssistantSample } from "@/app/developers/assistant/start-pilot";
import { AssistantVehicleSelector } from "@/components/developers/AssistantVehicleSelector";
import type { PartsAssistantTask } from "@/modules/demand-recovery/domain/enquiry-contract";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";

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
  task?: PartsAssistantTask | null;
  decisionState: string | null;
  summary: string | null;
  component: string | null;
  productReference: string | null;
  questions: string[];
  reasons: string[];
  evidenceReferences: string[];
  qualification?: {
    requestedQuantity: number | null;
    stock: { availableQuantity?: number; unitsPerPackage?: number; checkedAt?: string; unitPriceMinor?: number; currency?: string; deliveryDays?: number } | null;
    applications: { productReference: string; requiredConfiguration?: string; evidenceReference: string }[];
    proposedAction?: { quantity: number; suppliedUnits: number; approval: "REQUIRED" } | null;
  } | null;
};
type Conversation = {
  id: string;
  title: string;
  vehicle: { mode: "VIN"; vin: string } | { mode: "MODEL"; make: string; model: string; year?: number; variant?: string } | { mode: "PRODUCT" };
  datasetRevision: { id: string; name: string; classification: string; sourceReference?: string };
  turns: { message: string; result: Result }[];
};

const endpoint = "/api/account/enterprise-parts-enquiries";
const taskOptions = {
  FIND_PART: { label: "Find a part", description: "Find a supported option for a vehicle.", sample: "I need one engine air filter for a 2020 Honda Civic with the factory airbox." },
  CHECK_FITMENT: { label: "Check fitment", description: "Check one product against vehicle and configuration evidence.", sample: "Does SAMPLE-001 fit a 2020 Honda Civic?" },
  CHECK_STOCK: { label: "Check stock", description: "Review recorded availability and packaging.", sample: "What stock is recorded for SAMPLE-001?" },
} satisfies Record<PartsAssistantTask, { label: string; description: string; sample: string }>;

export function EnquiryAssistant({ organizations, initialOrganizationId, initialDatasetId }: { organizations: Organization[]; initialOrganizationId?: string; initialDatasetId?: string }) {
  const [organizationId, setOrganizationId] = useState(initialOrganizationId ?? organizations[0].id);
  const organization = organizations.find(({ id }) => id === organizationId)!;
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [opened, setOpened] = useState<Record<string, { id: string; title: string }[]>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [evidence, setEvidence] = useState<Result | null>(null);
  const [datasetId, setDatasetId] = useState(initialDatasetId ?? "");
  const selectedDatasetId = datasetId || organization.enquiryDatasetRevisions[0]?.id;
  const [task, setTask] = useState<PartsAssistantTask>("FIND_PART");
  const [productReference, setProductReference] = useState("");
  const [awayFromBottom, setAwayFromBottom] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef<{ payload: string; key: string } | null>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const last = conversation?.turns.findLast(({ result }) => result.executionState !== "FAILED" && result.executionState !== "CANCELLED")?.result;
  const clarifying = last?.decisionState === "NEEDS_CLARIFICATION";

  useEffect(() => {
    const area = transcript.current;
    if (area && !awayFromBottom) area.scrollTop = area.scrollHeight;
  }, [conversation, submitted, awayFromBottom]);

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
      setEvidence(null);
      setDrawer(false);
      setAwayFromBottom(false);
      updateAddress(organizationId, id);
    } catch {
      setError("Could not open the saved conversation.");
    } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    const fields = new FormData(event.currentTarget);
    const make = fields.get("make");
    const model = fields.get("model");
    const vin = fields.get("vin");
    if (!conversation && make && !model) {
      setError("Select a model for the chosen make, or clear the make to use the vehicle in your message.");
      return;
    }
    const vehicle = vin ? { mode: "VIN", vin } : make && model ? {
      mode: "MODEL", make, model,
      year: fields.get("year") ? Number(fields.get("year")) : undefined,
      variant: fields.get("variant") || undefined,
    } : undefined;
    const payload = JSON.stringify(last && conversation
      ? { message, conversationId: conversation.id, replyToRunId: last.runId, ...(clarifying ? {} : { intent: "FOLLOW_UP" }) }
      : { message, task, datasetRevisionId: conversation?.datasetRevision.id ?? fields.get("dataset"),
        ...(task === "FIND_PART" ? {} : { productReference }),
        ...(task === "CHECK_FITMENT" && fields.get("configuration") ? { configuration: fields.get("configuration") } : {}),
        vehicle: task === "CHECK_STOCK" ? undefined : vehicle });
    if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
    setBusy(true);
    setSubmitted(message.trim());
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
        setError(result.error === "VEHICLE_CONTEXT_REQUIRED"
          ? "Which vehicle is this for? Add its year, make and model to the message, or open Vehicle details."
          : `Could not complete the enquiry (${label}).${result.retryAt ? ` Try again after ${new Date(result.retryAt).toLocaleTimeString()}.` : ""}`);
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
    } finally { setBusy(false); setSubmitted(""); }
  }

  function reset() {
    setConversation(null);
    setEvidence(null);
    setDrawer(false);
    setAwayFromBottom(false);
    setMessage("");
    setDatasetId("");
    setTask("FIND_PART");
    setProductReference("");
    setError("");
    pending.current = null;
    updateAddress();
    requestAnimationFrame(() => composer.current?.focus());
  }

  async function activateSample(refresh = false) {
    setBusy(true);
    setError("");
    try {
      setDatasetId(await activateAssistantSample(organizationId, refresh));
      requestAnimationFrame(() => composer.current?.focus());
    } catch { setError("The sample dataset could not be opened."); }
    finally { setBusy(false); }
  }

  return (
    <main className={evidence ? "developer-assistant has-evidence" : "developer-assistant"}>
      {drawer && <button className="assistant-scrim" type="button" aria-label="Close conversation menu" onClick={() => setDrawer(false)} />}
      <aside className={drawer ? "assistant-sidebar is-open" : "assistant-sidebar"} id="assistant-sidebar" aria-label="Assistant workspace">
        <div className="assistant-brand"><Link href="/developers">SupercarDash</Link><button className="assistant-menu" type="button" aria-label="Close conversation menu" onClick={() => setDrawer(false)}>Close</button></div>
        <button className="assistant-new" type="button" disabled={busy} onClick={reset}>+ New conversation</button>
        <div className="assistant-history">
          <h2>Recent conversations</h2>
          {[...(opened[organizationId] ?? []), ...organization.enquiryConversations.filter((entry) => !opened[organizationId]?.some(({ id }) => id === entry.id))].slice(0, 20).map(({ id, title }) => (
            <button key={id} type="button" aria-current={conversation?.id === id ? "true" : undefined} disabled={busy} onClick={() => void open(id)}>{title}</button>
          ))}
        </div>
        <nav className="assistant-links" aria-label="Developer tools">
          <Link href="/developers/data">Data</Link><Link href="/developers/results">Results</Link><Link href="/developers/api">API</Link>
          <Link href="/developers/console">Account & keys</Link><a href="https://supercardash.com/">Consumer site</a>
        </nav>
        {organizations.length === 1 ? <p className="assistant-context-label">{organization.name}</p> : <fieldset className="assistant-context-label assistant-choice-group" disabled={busy}>
          <legend>Workspace</legend>
          {organizations.map(({ id, name }) => <label key={id}><input type="radio" name="assistant-workspace" checked={organizationId === id} onChange={() => { setOrganizationId(id); reset(); }} />{name}</label>)}
        </fieldset>}
      </aside>
      <section className="assistant-main">
        <header className="assistant-header">
          <button className="assistant-menu" type="button" aria-label="Open conversation menu" aria-expanded={drawer} aria-controls="assistant-sidebar" onClick={() => setDrawer(true)}>Menu</button>
          <h1>Parts Assistant</h1>
          {conversation && <span>{conversation.datasetRevision.classification === "SAMPLE" ? "Sample data" : "Private data"} · {conversation.datasetRevision.name}</span>}
        </header>
        <div className="assistant-transcript" ref={transcript} onScroll={(event) => {
          const area = event.currentTarget;
          setAwayFromBottom(area.scrollHeight - area.scrollTop - area.clientHeight > 96);
        }}>
          <div className="assistant-thread">
            {!conversation && !submitted && <section className="assistant-welcome">
              <h2>What part are you looking for?</h2>
              <p>Ask about a part and include the vehicle details you know.</p>
              <div className="developer-actions">
                {!organization.enquiryDatasetRevisions.some((item) => item.classification === "SAMPLE") && <button className="developer-primary" type="button" disabled={busy} onClick={() => void activateSample()}>Try sample data</button>}
                <Link href="/developers/data">Add my data</Link>
              </div>
              <div className="assistant-starters">{(Object.keys(taskOptions) as PartsAssistantTask[]).map((mode) => <button className="assistant-starter" type="button" key={mode} disabled={busy} aria-pressed={task === mode} onClick={() => {
                setTask(mode);
                const sample = organization.enquiryDatasetRevisions.find((item) => item.id === (datasetId || organization.enquiryDatasetRevisions[0]?.id) && item.classification === "SAMPLE");
                if (sample) {
                  setMessage(taskOptions[mode].sample);
                  setProductReference(mode === "FIND_PART" ? "" : "SAMPLE-001");
                }
                composer.current?.focus();
              }}><strong>{taskOptions[mode].label}</strong><span>{taskOptions[mode].description}</span></button>)}</div>
              {organization.enquiryDatasetRevisions.some((item) => item.classification === "SAMPLE") && <button className="assistant-secondary" type="button" disabled={busy} onClick={() => void activateSample(true)}>Refresh sample inventory</button>}
            </section>}
            {conversation?.turns.map(({ message, result }) => (
              <div className="assistant-turn" key={result.runId}>
                <p className="assistant-user-message">{message}</p>
                <article className="assistant-answer">
                  <strong>{result.decisionState?.toLowerCase().replaceAll("_", " ") ?? (result.task ? taskOptions[result.task].label : result.executionState.toLowerCase().replaceAll("_", " "))}</strong>
                  {result.summary && <p>{result.summary}</p>}
                  {result.productReference && <p>Part {result.productReference}{result.qualification?.requestedQuantity ? ` · ${result.qualification.requestedQuantity} units requested` : ""}</p>}
                  {result.productReference && <StockSummary stock={result.qualification?.stock} />}
                  {result.qualification?.proposedAction && <p>{result.qualification.proposedAction.quantity} packages supply {result.qualification.proposedAction.suppliedUnits} units. Human review is required.</p>}
                  {[...result.reasons, ...result.questions].map((text, index) => <p key={index}>{text}</p>)}
                  {(result.evidenceReferences.length > 0 || result.qualification?.stock) && <button className="assistant-secondary" type="button" onClick={() => setEvidence(result)}>View evidence</button>}
                </article>
              </div>
            ))}
            {submitted && <div className="assistant-turn"><p className="assistant-user-message">{submitted}</p><p className="assistant-answer" role="status">Analyzing enquiry…</p></div>}
            {error && <p className="developer-warning" role="alert">{error}</p>}
            {conversation && last?.executionState === "COMPLETED" && !last.task && conversation.vehicle.mode !== "PRODUCT" && <details>
              <summary>Use this in your application</summary>
              <p className="developer-muted">POST /api/v1/parts/enquiries with your API key and a new Idempotency-Key.</p>
              <pre className="developer-api-example">{JSON.stringify({ datasetRevisionId: conversation.datasetRevision.id, message: conversation.turns[0]?.message, vehicle: conversation.vehicle }, null, 2)}</pre>
            </details>}
          </div>
        </div>
        {awayFromBottom && <button className="assistant-jump" type="button" onClick={() => setAwayFromBottom(false)}>Jump to latest</button>}
        <form className="assistant-composer" onSubmit={submit}>
          {!conversation && <div className="assistant-controls">
            {organization.enquiryDatasetRevisions.length === 1 && <p className="assistant-dataset-label">
              <input type="hidden" name="dataset" value={selectedDatasetId} />
              {organization.enquiryDatasetRevisions[0].name}
            </p>}
            {organization.enquiryDatasetRevisions.length > 1 && <fieldset className="assistant-choice-group assistant-dataset-choices" disabled={busy}>
              <legend>Dataset</legend>
              {organization.enquiryDatasetRevisions.map(({ id, name, classification }) => <label key={id}>
                <input type="radio" name="dataset" value={id} checked={selectedDatasetId === id} onChange={() => setDatasetId(id)} />
                {name} <span className="developer-muted">({classification === "SAMPLE" ? "sample" : "private"})</span>
              </label>)}
            </fieldset>}
            {task !== "FIND_PART" && <label>Product reference<input value={productReference} required maxLength={160} onChange={(event) => setProductReference(event.target.value)} /></label>}
            {task !== "CHECK_STOCK" && <AssistantVehicleSelector fitment={task === "CHECK_FITMENT"} disabled={busy} />}
          </div>}
          <div className="assistant-input">
            <textarea ref={composer} aria-label={clarifying ? "Your clarification" : "Ask about a part"} placeholder={clarifying ? "Answer the clarification…" : "Ask about a part…"} value={message} required maxLength={clarifying ? 500 : 1000} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
            <button aria-label="Submit enquiry" type="submit" disabled={busy || !message.trim() || !organization.enquiryDatasetRevisions.length}>Send</button>
          </div>
          {conversation && !clarifying && <p className="developer-muted">Ask about this result, its evidence, packaging, or stock. Use New conversation to check another part.</p>}
        </form>
      </section>
      {evidence && conversation && <aside className="assistant-evidence" aria-label="Enquiry evidence">
        <div className="assistant-brand"><h2>Evidence</h2><button type="button" aria-label="Close evidence" onClick={() => setEvidence(null)}>Close</button></div>
        <p><strong>{conversation.datasetRevision.name}</strong></p>
        <p>{conversation.datasetRevision.sourceReference}</p>
        {evidence.qualification?.applications.map((application, index) => <section key={index}>
          <h3>{application.productReference}</h3>
          <p>{application.requiredConfiguration ?? "No configuration condition supplied."}</p>
        </section>)}
        {evidence.qualification?.stock && <section>
          <h3>Recorded inventory</h3>
          <p>{evidence.qualification.stock.availableQuantity ?? "Unknown"} packages recorded · {evidence.qualification.stock.unitsPerPackage ?? "Unknown"} units per package</p>
          {evidence.qualification.stock.checkedAt && <p>Checked {new Date(evidence.qualification.stock.checkedAt).toLocaleString()}</p>}
          {typeof evidence.qualification.stock.unitPriceMinor === "number" && <p>{formatRecordedPrice(evidence.qualification.stock.unitPriceMinor, evidence.qualification.stock.currency)} per package</p>}
          {typeof evidence.qualification.stock.deliveryDays === "number" && <p>Delivery estimate: {evidence.qualification.stock.deliveryDays} days</p>}
          {evidence.decisionState === "INVENTORY_REFRESH_REQUIRED" && <p>Refresh inventory before quoting.</p>}
        </section>}
        <details><summary>Source references</summary><p>Revision: {conversation.datasetRevision.id}</p><ul>{evidence.evidenceReferences.map((reference) => <li key={reference}>{reference}</li>)}</ul></details>
      </aside>}
    </main>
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

function formatRecordedPrice(amount: number, currency?: string) {
  if (currency && /^[A-Z]{3}$/i.test(currency)) {
    const formatter = new Intl.NumberFormat(undefined, { style: "currency", currency, currencyDisplay: "code" });
    return formatter.format(amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2));
  }
  return `${amount} minor units (currency unspecified)`;
}

function StockSummary({ stock }: { stock?: NonNullable<Result["qualification"]>["stock"] }) {
  if (typeof stock?.availableQuantity !== "number") return <p className="assistant-stock"><strong>Stock:</strong> no count recorded</p>;
  const checked = stock.checkedAt ? new Date(stock.checkedAt) : null;
  const checkedLabel = checked && Number.isFinite(checked.getTime()) ? checked.toLocaleDateString() : null;
  return <p className="assistant-stock">
    <strong>Stock:</strong> {stock.availableQuantity} {stock.availableQuantity === 1 ? "package" : "packages"} recorded
    {typeof stock.unitsPerPackage === "number" && ` · ${stock.unitsPerPackage} ${stock.unitsPerPackage === 1 ? "unit" : "units"} per package`}
    {checkedLabel && ` · Checked ${checkedLabel}`}
    {!fresh(stock.checkedAt, new Date()) && <span className="assistant-stock-stale"> · Refresh needed</span>}
  </p>;
}
