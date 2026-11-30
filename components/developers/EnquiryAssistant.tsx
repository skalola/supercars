"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { activateAssistantSample, manageAssistantConversation } from "@/app/developers/assistant/start-pilot";
import { AssistantVehicleSelector, vehicleLabel, type AssistantVehicle } from "@/components/developers/AssistantVehicleSelector";
import type { PartsAssistantTask } from "@/modules/demand-recovery/domain/enquiry-contract";
import { aiLimitMessages, type AiAllowance } from "@/modules/demand-recovery/domain/recovery-ai-quota";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { createAdviserReply } from "@/modules/demand-recovery/domain/adviser-reply";

type HistoryEntry = { id: string; title: string; pinned: boolean; canManage: boolean };

type Organization = {
  id: string;
  name: string;
  enquiryDatasetRevisions: { id: string; name: string; classification: string }[];
  enquiryConversations: HistoryEntry[];
  auditEvents: { requestId: string | null }[];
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
    configuration?: string | null;
    position?: string | null;
    stock: { availableQuantity?: number; unitsPerPackage?: number; checkedAt?: string; unitPriceMinor?: number; currency?: string; deliveryDays?: number } | null;
    applications: { productReference: string; requiredConfiguration?: string; evidenceReference: string }[];
    proposedAction?: { quantity: number; suppliedUnits: number; approval: "REQUIRED" } | null;
    fitmentSupported?: boolean;
  } | null;
};
type Conversation = {
  id: string;
  title: string;
  vehicle: { mode: "VIN"; vin: string; identity?: { make: string; model: string; year?: number; variant?: string | null } } | { mode: "MODEL"; make: string; model: string; year?: number; variant?: string } | { mode: "PRODUCT" };
  datasetRevision: { id: string; name: string; classification: string; sourceReference?: string };
  turns: { message: string; result: Result }[];
};

const subscribeToLocalTime = () => () => undefined;
const endpoint = "/api/account/enterprise-parts-enquiries";
const taskOptions = { FIND_PART: "Find a part", CHECK_FITMENT: "Check fitment", CHECK_STOCK: "Check stock" } satisfies Record<PartsAssistantTask, string>;

export function EnquiryAssistant({ allowance, organizations, initialOrganizationId, initialDatasetId }: { allowance: AiAllowance; organizations: Organization[]; initialOrganizationId?: string; initialDatasetId?: string }) {
  const [usageUpdate, setUsageUpdate] = useState<AiAllowance>();
  const localTime = useSyncExternalStore(subscribeToLocalTime, () => true, () => false);
  const usage = usageUpdate && usageUpdate.resetsAt >= allowance.resetsAt ? usageUpdate : allowance;
  const [organizationId, setOrganizationId] = useState(initialOrganizationId ?? organizations[0].id);
  const organization = organizations.find(({ id }) => id === organizationId)!;
  const [selectedVehicle, setSelectedVehicle] = useState<AssistantVehicle | null>(null);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [opened, setOpened] = useState<Record<string, HistoryEntry[]>>({});
  const [historyMenu, setHistoryMenu] = useState<string | null>(null);
  const serverHistory = organization.enquiryConversations;
  const localHistory = (opened[organizationId] ?? []).filter((entry) => !serverHistory.some(({ id }) => id === entry.id));
  const history = [...serverHistory.filter(({ pinned }) => pinned), ...localHistory, ...serverHistory.filter(({ pinned }) => !pinned)].slice(0, 20);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [evidence, setEvidence] = useState<Result | null>(null);
  const [datasetId, setDatasetId] = useState(initialDatasetId ?? "");
  const companyCatalogId = organization.auditEvents[0]?.requestId;
  const selectedDataset = organization.enquiryDatasetRevisions.find(({ id }) => id === (datasetId || companyCatalogId));
  const selectedDatasetId = selectedDataset?.id;
  const [task, setTask] = useState<PartsAssistantTask | "">("");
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
      setSelectedVehicle(null);
      setConversation(saved);
    }).catch(() => { if (!controller.signal.aborted) setError("Could not reopen the saved conversation."); });
    return () => controller.abort();
  }, [organizations]);

  async function open(id: string) {
    setBusy(true);
    setError("");
    try {
      setConversation(await fetchConversation(organizationId, id));
      setSelectedVehicle(null);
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
    const vehicle = selectedVehicle?.mode === "VIN" ? { mode: "VIN", vin: selectedVehicle.vin }
      : selectedVehicle ? { mode: "MODEL", make: selectedVehicle.make.name, model: selectedVehicle.model.name,
        year: selectedVehicle.year, variant: selectedVehicle.variant }
      : undefined;
    const payload = JSON.stringify(last && conversation
      ? { message, conversationId: conversation.id, replyToRunId: last.runId, ...(clarifying ? {} : { intent: "FOLLOW_UP" }) }
      : { message, ...(task ? { task } : {}), datasetRevisionId: conversation?.datasetRevision.id ?? fields.get("dataset"),
        ...(task === "CHECK_FITMENT" || task === "CHECK_STOCK" ? { productReference } : {}),
        ...(task !== "CHECK_STOCK" && selectedVehicle?.configuration ? { configuration: selectedVehicle.configuration } : {}),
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
      if (result.allowance) setUsageUpdate(result.allowance);
      if (!response.ok || result.executionState === "FAILED" || result.executionState === "CANCELLED") {
        const reason = typeof result.error === "string" ? result.error : "";
        const label = reason ? reason.toLowerCase().replaceAll("_", " ") : "request failed";
        const limitMessage = Object.hasOwn(aiLimitMessages, reason) ? aiLimitMessages[reason] : undefined;
        const detail = limitMessage ?? (reason === "VEHICLE_CONTEXT_REQUIRED"
          ? "Which vehicle is this for? Add its year, make and model to the message, or choose Add vehicle."
          : reason === "VEHICLE_CONTEXT_CONFLICT" ? "Which vehicle should I use? Edit the selected vehicle or update the vehicle in your message."
          : reason === "CONVERSATION_VEHICLE_CONFLICT" ? "Is this for a different vehicle? Start a new enquiry to keep the answers in this conversation tied to its original vehicle."
          : reason === "ENQUIRY_INTENT_REQUIRED" ? "Would you like price and stock, or vehicle compatibility? Add that to the enquiry."
          : reason === "ONE_PRODUCT_REFERENCE_REQUIRED" ? "Which part number should we check first?"
          : reason === "SELECT_LISTED_PRODUCT" ? "Choose one of the listed products to continue."
          : `Could not complete the enquiry (${label}).`);
        setError(detail + (result.retryAt ? ` Try again after ${formatQuotaTime(result.retryAt)}.` : ""));
        if (response.status < 500 || result.runRecorded) pending.current = null;
        return;
      }
      if (result.executionState === "RUNNING" || result.executionState === "CANCEL_REQUESTED") {
        setError("This enquiry is still being processed. Submit the same message to recover the result.");
        return;
      }
      const saved = await fetchConversation(organizationId, result.conversationId);
      updateAddress(organizationId, saved.id);
      setConversation(saved);
      setSelectedVehicle(null);
      if (saved.id !== conversation?.id) {
        setOpened((recent) => ({ ...recent, [organizationId]: [{ id: saved.id, title: saved.title, pinned: false, canManage: true }, ...(recent[organizationId] ?? [])].slice(0, 20) }));
      }
      setMessage("");
      pending.current = null;
    } catch {
      setError("The request could not be confirmed. Submit the same message to recover it.");
    } finally { setBusy(false); setSubmitted(""); }
  }

  function reset() {
    setConversation(null);
    setSelectedVehicle(null);
    setHistoryMenu(null);
    setEvidence(null);
    setDrawer(false);
    setAwayFromBottom(false);
    setMessage("");
    setTask("");
    setProductReference("");
    setError("");
    pending.current = null;
    updateAddress();
    requestAnimationFrame(() => composer.current?.focus());
  }

  async function manageHistory(id: string, action: "pin" | "unpin" | "delete") {
    if (action === "delete" && !window.confirm("Delete this conversation from the Assistant?")) return;
    setBusy(true);
    setError("");
    // Clear the selected conversation's address before revalidation can reopen it.
    const deletingCurrent = action === "delete" && conversation?.id === id;
    if (deletingCurrent) updateAddress();
    try {
      if (!await manageAssistantConversation(organizationId, id, action)) throw new Error();
      if (action === "delete") {
        setOpened((recent) => ({ ...recent, [organizationId]: (recent[organizationId] ?? []).filter((entry) => entry.id !== id) }));
        if (deletingCurrent) reset();
      }
      setHistoryMenu(null);
    } catch {
      if (deletingCurrent) updateAddress(organizationId, id);
      setError("Could not update the saved conversation.");
    } finally { setBusy(false); }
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
        <button className="assistant-new" type="button" disabled={busy} onClick={reset}>+ New enquiry</button>
        <div className="assistant-history">
          <h2>Recent conversations</h2>
          {history.map(({ id, title, pinned, canManage }) => (
            <div key={id} className="assistant-history-item" onKeyDown={(event) => {
              if (event.key === "Escape" && historyMenu === id) {
                setHistoryMenu(null);
                event.currentTarget.querySelector<HTMLButtonElement>(".assistant-history-options")?.focus();
                event.stopPropagation();
              }
            }}>
              <div className="assistant-history-row">
                {pinned && <svg width="14" height="14" viewBox="0 0 24 24" role="img" aria-label="Pinned" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 17v5M5 17h14v-2l-3-3V5l2-2H6l2 2v7l-3 3z" /></svg>}
                <button className="assistant-history-title" type="button" aria-current={conversation?.id === id ? "true" : undefined} disabled={busy} onClick={() => { setHistoryMenu(null); void open(id); }}>{title}</button>
                {canManage && <button className="assistant-history-options" type="button" aria-label={`Options for ${title}`} aria-expanded={historyMenu === id} disabled={busy} onClick={() => setHistoryMenu(historyMenu === id ? null : id)}><span aria-hidden="true">⋯</span></button>}
              </div>
              {canManage && historyMenu === id && <div className="assistant-history-actions">
                <button type="button" disabled={busy} onClick={() => void manageHistory(id, pinned ? "unpin" : "pin")}>{pinned ? "Unpin" : "Pin"}</button>
                <button type="button" disabled={busy} onClick={() => void manageHistory(id, "delete")}>Delete</button>
              </div>}
            </div>
          ))}
        </div>
        <nav className="assistant-links" aria-label="Developer tools">
          <Link href="/developers/data">Data</Link><Link href="/developers/results">Results</Link><Link href="/developers/api">API</Link>
          <Link href="/developers/console">Account & keys</Link><a href="https://supercardash.com/">Consumer site</a>
        </nav>
        {organizations.length === 1 ? <p className="assistant-context-label">{organization.name}</p> : <fieldset className="assistant-context-label assistant-choice-group" disabled={busy}>
          <legend>Workspace</legend>
          {organizations.map(({ id, name }) => <label key={id}><input type="radio" name="assistant-workspace" checked={organizationId === id} onChange={() => { setOrganizationId(id); setDatasetId(""); reset(); }} />{name}</label>)}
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
              <h2>New customer enquiry</h2>
              <p>Paste what the customer asked. Include any vehicle or part details they already gave you.</p>
              {!selectedDataset && <div className="developer-actions">
                {companyCatalogId && <p>Your company catalog is unavailable. Select an authorized revision or ask an administrator to activate one.</p>}
                <button className="developer-primary" type="button" disabled={busy} onClick={() => void activateSample()}>Try sample data</button>
                <Link href="/developers/data">Add my data</Link>
              </div>}
              {selectedDataset?.classification === "SAMPLE" && <div className="developer-actions">
                <button className="assistant-secondary" type="button" onClick={() => { setMessage("Do you have two of SAMPLE-001?"); composer.current?.focus(); }}>Try a sample enquiry</button>
                <button className="assistant-secondary" type="button" disabled={busy} onClick={() => void activateSample(true)}>Refresh sample inventory</button>
              </div>}
            </section>}
            {conversation?.turns.map(({ message, result }) => (
              <div className="assistant-turn" key={result.runId}>
                <p className="assistant-user-message">{message}</p>
                <article className="assistant-answer">
                  <strong>{result.decisionState === "NEEDS_CLARIFICATION" ? "Customer detail needed" : result.decisionState === "READY_FOR_APPROVAL" || result.qualification?.fitmentSupported || (result.task === "CHECK_STOCK" && !result.decisionState) ? "Options ready" : result.decisionState ? "Specialist review needed" : result.task ? taskOptions[result.task] : result.executionState.toLowerCase().replaceAll("_", " ")}</strong>
                  {result.summary && <p>{result.summary}</p>}
                  {result.runId === last?.runId && (result.component || result.qualification?.position || result.qualification?.configuration) && <p className="developer-muted">{[
                    result.component, result.qualification?.position, result.qualification?.configuration ? `Supplied configuration: ${result.qualification.configuration}` : null,
                  ].filter(Boolean).join(" · ")}</p>}
                  {result.productReference && <p>Part {result.productReference}{result.qualification?.requestedQuantity ? ` · ${result.qualification.requestedQuantity} units requested` : ""}</p>}
                  {result.productReference && <StockSummary stock={result.qualification?.stock} />}
                  {result.qualification?.proposedAction && <p>{result.qualification.proposedAction.quantity} packages supply {result.qualification.proposedAction.suppliedUnits} units. Human review is required.</p>}
                  {[...result.reasons, ...result.questions].map((text, index) => <p key={index}>{text}</p>)}
                  {result.runId === last?.runId && clarifying && <ClarificationChoices result={result} onChoose={(choice) => {
                    setMessage(choice);
                    composer.current?.focus();
                  }} />}
                  {(result.evidenceReferences.length > 0 || result.qualification?.stock) && <button className="assistant-secondary" type="button" onClick={() => setEvidence(result)}>View evidence</button>}
                  {result.runId === last?.runId && result.executionState === "COMPLETED" && <ReplyDraft
                    draft={createAdviserReply(result, conversation.datasetRevision.classification === "SAMPLE")}
                  />}
                </article>
              </div>
            ))}
            {submitted && <div className="assistant-turn"><p className="assistant-user-message">{submitted}</p><p className="assistant-answer" role="status">Analyzing enquiry…</p></div>}
            {conversation && last?.executionState === "COMPLETED" && !last.task && conversation.vehicle.mode !== "PRODUCT" && <details>
              <summary>Use this in your application</summary>
              <p className="developer-muted">POST /api/v1/parts/enquiries with your API key and a new Idempotency-Key.</p>
              <pre className="developer-api-example">{JSON.stringify({ datasetRevisionId: conversation.datasetRevision.id, message: conversation.turns[0]?.message, vehicle: conversation.vehicle.mode === "VIN" ? { mode: "VIN", vin: conversation.vehicle.vin } : conversation.vehicle }, null, 2)}</pre>
            </details>}
          </div>
        </div>
        {awayFromBottom && <button className="assistant-jump" type="button" onClick={() => setAwayFromBottom(false)}>Jump to latest</button>}
        <form className="assistant-composer" onSubmit={submit}>
          {error && <p className="developer-warning" role="alert">{error}</p>}
          {!conversation && <div className="assistant-controls">
            <input type="hidden" name="dataset" value={selectedDatasetId ?? ""} />
            <p className="assistant-dataset-label">{selectedDataset ? `Using ${selectedDataset.name}${selectedDataset.classification === "SAMPLE" ? " · Sample data" : ""}` : "No company catalog selected"}</p>
            {organization.enquiryDatasetRevisions.length > 0 && <details><summary>Change catalog</summary>
              <fieldset className="assistant-choice-group assistant-dataset-choices" disabled={busy}>
                <legend>Catalog revision</legend>
                {companyCatalogId && <button type="button" className="assistant-secondary" onClick={() => setDatasetId("")}>Use company catalog</button>}
                {organization.enquiryDatasetRevisions.map(({ id, name, classification }) => <label key={id}>
                  <input type="radio" name="catalog-choice" checked={selectedDatasetId === id} onChange={() => setDatasetId(id)} />
                  {name} <span className="developer-muted">({classification === "SAMPLE" ? "sample" : "private"})</span>
                </label>)}
              </fieldset>
            </details>}
            <details><summary>Advanced</summary>
              <fieldset className="assistant-choice-group" disabled={busy}><legend>Task override</legend>
                <label><input type="radio" name="task-override" checked={!task} onChange={() => setTask("")} />Automatic</label>
                {(Object.keys(taskOptions) as PartsAssistantTask[]).map((mode) => <label key={mode}><input type="radio" name="task-override" checked={task === mode} onChange={() => setTask(mode)} />{taskOptions[mode]}</label>)}
              </fieldset>
            </details>
            {(task === "CHECK_STOCK" || task === "CHECK_FITMENT") && <label>Product reference<input value={productReference} required maxLength={160} onChange={(event) => setProductReference(event.target.value)} /></label>}

          </div>}
          {!conversation && task !== "CHECK_STOCK" && <AssistantVehicleSelector vehicle={selectedVehicle} onChange={setSelectedVehicle} fitment={task === "CHECK_FITMENT"} disabled={busy} />}
          {conversation && conversation.vehicle.mode !== "PRODUCT" && <p className="assistant-vehicle-saved">
            <span aria-hidden="true">🚗</span> {conversation.vehicle.mode === "MODEL" ? vehicleLabel(conversation.vehicle)
              : conversation.vehicle.identity ? vehicleLabel(conversation.vehicle.identity) : `VIN ending ${conversation.vehicle.vin.slice(-6)}`}
          </p>}
          <div className="assistant-input">
            <textarea ref={composer} aria-label={clarifying ? "Your clarification" : "Ask about a part"} placeholder={clarifying ? "Paste the customer’s reply…" : "Paste a customer’s enquiry, VIN, or part number."} value={message} required maxLength={last ? 500 : 1000} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
            <button aria-label="Submit enquiry" type="submit" disabled={busy || !message.trim() || (!conversation && !selectedDatasetId)}>Send</button>
          </div>
          <p className="developer-muted assistant-allowance" aria-live="polite">
            <strong>{usage.admin ? "Admin testing: " : ""}{usage.remaining} of {usage.limit} AI runs remaining{usage.admin ? "" : " today"}.</strong>
            {localTime && <> Resets <time dateTime={usage.resetsAt}>{formatQuotaTime(usage.resetsAt)}</time>.</>}
            {" "}An AI-backed clarification can use another run. Viewing or copying saved results uses none.
          </p>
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

function formatQuotaTime(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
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

function ClarificationChoices({ result, onChoose }: { result: Result; onChoose: (choice: string) => void }) {
  const applications = result.qualification?.applications ?? [];
  const candidates = [...new Map(applications.map((row) => [row.productReference, row])).values()];
  const conditions = [...new Set(applications.flatMap((row) => row.requiredConfiguration ? [row.requiredConfiguration] : []))];
  if (result.questions.includes("Do you need price and stock, or vehicle compatibility?")) {
    return <div className="assistant-quick-replies">
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Price and stock")}>Price and stock</button>
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Vehicle compatibility")}>Vehicle compatibility</button>
    </div>;
  }
  if (result.questions.includes("Which listed product should we check?") && candidates.length > 0) {
    const option = ({ productReference, requiredConfiguration }: typeof candidates[number]) => <button className="assistant-secondary" key={productReference} type="button" onClick={() => onChoose(productReference)}>
      {productReference}{requiredConfiguration ? ` · ${requiredConfiguration}` : ""}
    </button>;
    return <div className="assistant-quick-replies">
      {candidates.slice(0, 4).map(option)}
      {candidates.length > 4 && <details><summary>More products</summary>{candidates.slice(4).map(option)}</details>}
    </div>;
  }
  if (conditions.length && result.questions.some((question) => /configuration/i.test(question))) {
    return <div role="group" aria-label="Confirm vehicle configuration" className="assistant-quick-replies">
      {conditions.slice(0, 5).map((condition) => <button className="assistant-secondary" key={condition} type="button" onClick={() => onChoose(condition)}>{condition}</button>)}
      <button className="assistant-secondary" type="button" onClick={() => onChoose("Not sure")}>Not sure</button>
    </div>;
  }
  return null;
}

function ReplyDraft({ draft }: { draft: ReturnType<typeof createAdviserReply> }) {
  const [text, setText] = useState(draft.text);
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Copied.");
    } catch { setNotice("Select and copy the draft from the text field."); }
  }
  return <section className="assistant-reply-draft">
    <label>Customer reply draft<textarea value={text} onChange={(event) => setText(event.target.value)} rows={4} /></label>
    <button className="assistant-secondary" type="button" disabled={!text.trim()} onClick={() => void copy()}>{draft.action}</button>
    <span role="status">{notice}</span>
  </section>;
}
