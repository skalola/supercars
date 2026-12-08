"use client";

import { PlaygroundProfiles } from "./showcase/PlaygroundProfiles";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { prepareAssistantDemo, manageAssistantConversation } from "@/app/developers/assistant/start-pilot";
import { AssistantVehicleSelector, vehicleLabel, type AssistantVehicle } from "@/components/vehicles/AssistantVehicleSelector";
import { EvidenceDetails } from "./showcase/EvidenceDetails";
import { fitmentLabels, PartsSolutionView } from "./PartsSolutionView";
import type { PartsSolution } from "@/modules/demand-recovery/domain/parts-solution";
import type { PartsAssistantTask } from "@/modules/demand-recovery/domain/enquiry-contract";
import { aiLimitMessages, type AiAllowance } from "@/modules/demand-recovery/domain/recovery-ai-quota";
import { fresh } from "@/modules/demand-recovery/domain/recovery-case-planner";
import { createAdviserReply } from "@/modules/demand-recovery/domain/adviser-reply";

import { automotiveDemoPrompts, isAutomotiveDemoSource } from "@/modules/demand-recovery/domain/automotive-demo";

type HistoryEntry = { id: string; title: string; pinned: boolean; canManage: boolean };

type Organization = {
  id: string;
  name: string;
  enquiryDatasetRevisions: { id: string; name: string; classification: string; sourceReference: string }[];
  enquiryConversations: HistoryEntry[];
  auditEvents: { requestId: string | null }[];
};
type Result = {
  solution?: PartsSolution;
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
    applications: { productReference: string; productType?: string; requiredConfiguration?: string; evidenceReference: string }[];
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

const inquiryErrors: Readonly<Record<string,string>> = {
  VEHICLE_CONTEXT_REQUIRED: "Which vehicle is this for? Add its year, make and model to the message, or choose Add vehicle.",
  COMPANY_PROVIDER_NOT_APPROVED: "Use an exact part number or catalog component. AI interpretation is unavailable for this company dataset.",
  VEHICLE_CONTEXT_CONFLICT: "Which vehicle should I use? Edit the selected vehicle or update the vehicle in your message.",
  CONVERSATION_VEHICLE_CONFLICT: "Is this for a different vehicle? Start a new inquiry to keep the answers in this conversation tied to its original vehicle.",
  ENQUIRY_INTENT_REQUIRED: "Would you like price and stock, or vehicle compatibility? Add that to the inquiry.",
  ONE_PRODUCT_REFERENCE_REQUIRED: "Which part number should we check first?",
  SELECT_LISTED_PRODUCT: "Choose one of the listed products to continue.",
  PROVIDER_NOT_CONFIGURED: "AI interpretation is unavailable in this workspace. You can still check an exact catalog reference.",
  PROVIDER_UNAVAILABLE: "The AI provider is unavailable. Your draft is saved in this composer.",
  PROVIDER_TIMEOUT: "The AI provider timed out. Your draft is still here.",
  AUTHENTICATION_REQUIRED: "Your session has expired. Sign in again to continue.",
};

export function EnquiryAssistant({ allowance, organizations, initialOrganizationId, initialDatasetId, sampleDraft }: { sampleDraft?: string; allowance: AiAllowance; organizations: Organization[]; initialOrganizationId?: string; initialDatasetId?: string }) {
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
  const [message, setMessage] = useState(sampleDraft ?? "");
  const [noteStatus, setNoteStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [evidence, setEvidence] = useState<Result | null>(null);
  const [datasetId, setDatasetId] = useState(initialDatasetId ?? "");
  const [demoMode, setDemoMode] = useState<boolean | undefined>(sampleDraft ? true : undefined);
  const [demoRevisionId, setDemoRevisionId] = useState<string>();
  const companyCatalogId = organization.auditEvents[0]?.requestId;
  const selectedDataset = organization.enquiryDatasetRevisions.find(({ id }) => id === (datasetId || companyCatalogId));
  const demo = demoMode ?? (selectedDataset?.classification === "SAMPLE" || (!datasetId && !companyCatalogId));
  const selectedDatasetId = demoMode === true || demo && !selectedDataset ? demoRevisionId : selectedDataset?.id;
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

  async function addNote(files: FileList) {
    if (busy) return;
    const file = files[0];
    if (files.length !== 1 || !/\.txt$/i.test(file.name) || file.size > 8192) {
      setNoteStatus("Choose one plain-text (.txt) note under 8 KB.");
      return;
    }
    const field = composer.current;
    const original = field?.value;
    const limit = field?.maxLength ?? 0;
    try {
      const note = (await file.text()).trim();
      if (!field || field !== composer.current || original !== field.value) {
        setNoteStatus("The draft changed while the note was loading. Attach it again.");
        return;
      }
      const draft = [original?.trim(), note].filter(Boolean).join("\n\n");
      if (!note || /[\u0000\uFFFD]/.test(note) || draft.length > limit) {
        setNoteStatus(`Add a readable, nonempty text note that fits within the ${limit}-character inquiry limit.`);
        return;
      }
      setMessage(draft);
      setNoteStatus("Note added to the draft. Review it before sending.");
      field.focus();
    } catch {
      setNoteStatus("The note could not be read. Try a different text file.");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    const vehicle = selectedVehicle?.mode === "VIN" ? { mode: "VIN", vin: selectedVehicle.vin }
      : selectedVehicle ? { mode: "MODEL", make: selectedVehicle.make.name, model: selectedVehicle.model.name,
        year: selectedVehicle.year, variant: selectedVehicle.variant }
      : undefined;
    setBusy(true);
    setSubmitted(message.trim());
    setNoteStatus("");
    setError("");
    try {
      const revision = conversation?.datasetRevision.id ?? selectedDatasetId ?? (demo ? await prepareAssistantDemo(organizationId) : undefined);
      if (!revision) { setError("Activate an approved company dataset or switch to demo mode."); return; }
      if (demo && !selectedDatasetId) setDemoRevisionId(revision);
      const payload = JSON.stringify(last && conversation
        ? { message, conversationId: conversation.id, replyToRunId: last.runId, ...(clarifying ? {} : { intent: "FOLLOW_UP" }) }
        : { message, datasetRevisionId: revision, vehicle });
      if (pending.current?.payload !== payload) pending.current = { payload, key: crypto.randomUUID() };
      const response = await fetch(`${endpoint}?${new URLSearchParams({ organizationId })}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": pending.current.key },
        body: payload,
      });
      const result = await response.json();
      if (result.allowance) setUsageUpdate(result.allowance);
      if (!response.ok || result.executionState === "FAILED" || result.executionState === "CANCELLED") {
        const reason = typeof result.error === "string" ? result.error : "";
        const limitMessage = Object.hasOwn(aiLimitMessages, reason) ? aiLimitMessages[reason] : undefined;
        const detail = limitMessage ?? (Object.hasOwn(inquiryErrors, reason) ? inquiryErrors[reason] : "The inquiry could not be completed. Your draft is still here.");
        setError(detail + (result.retryAt ? ` Try again after ${formatQuotaTime(result.retryAt)}.` : ""));
        if (response.status < 500 || result.runRecorded) pending.current = null;
        return;
      }
      if (result.executionState === "RUNNING" || result.executionState === "CANCEL_REQUESTED") {
        setError("This inquiry is still being processed. Submit the same message to recover the result.");
        return;
      }
      const saved = await fetchConversation(organizationId, result.conversationId);
      updateAddress(organizationId, saved.id);
      setConversation(saved);
      setSelectedVehicle(null);
      if (saved.id !== conversation?.id) {
        setOpened((recent) => ({ ...recent, [organizationId]: [{ id: saved.id, title: saved.title, pinned: false, canManage: true }, ...(recent[organizationId] ?? [])].slice(0, 20) }));
      }
      setMessage((draft) => draft === message ? "" : draft);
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

  return (
    <main className={evidence ? "developer-assistant has-evidence" : "developer-assistant"}>
      {drawer && <button className="assistant-scrim" type="button" aria-label="Close conversation menu" onClick={() => setDrawer(false)} />}
      <aside className={drawer ? "assistant-sidebar is-open" : "assistant-sidebar"} id="assistant-sidebar" aria-label="Assistant workspace">
        <div className="assistant-brand"><Link href="/developers">SupercarDash</Link><button className="assistant-menu" type="button" aria-label="Close conversation menu" onClick={() => setDrawer(false)}>Close</button></div>
        <button className="assistant-new" type="button" disabled={busy} onClick={reset}>+ New inquiry</button>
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
          <Link href="/developers">Intelligence overview</Link><Link href="/developers/data">Data</Link><Link href="/developers/results">Results</Link><Link href="/developers/api">API</Link>
          <Link href="/developers/console">Account & keys</Link><a href="https://supercardash.com/">Consumer site</a>
          {usage.admin && <><a href="https://supercardash.com/admin">Site admin</a><a href="https://supercardash.com/admin/ai-usage">AI diagnostics</a></>}
        </nav>
        <details className="developer-muted assistant-allowance"><summary aria-live="polite">
            <strong>{usage.admin ? "Admin testing: " : ""}{usage.remaining} of {usage.limit} AI runs remaining{usage.admin ? "" : " today"}.</strong></summary>
            {localTime && <> Resets <time dateTime={usage.resetsAt}>{formatQuotaTime(usage.resetsAt)}</time>.</>}
            {" "}An AI-backed clarification can use another run. Viewing or copying saved results uses none.
          </details>
        {organizations.length === 1 ? <p className="assistant-context-label">{organization.name}</p> : <fieldset className="assistant-context-label assistant-choice-group" disabled={busy}>
          <legend>Workspace</legend>
          {organizations.map(({ id, name }) => <label key={id}><input type="radio" name="assistant-workspace" checked={organizationId === id} onChange={() => { setOrganizationId(id); setDatasetId(""); setDemoMode(undefined); setDemoRevisionId(undefined); reset(); }} />{name}</label>)}
        </fieldset>}
      </aside>
      <section className="assistant-main">
        <header className="assistant-header">
          <button className="assistant-menu" type="button" aria-label="Open conversation menu" aria-expanded={drawer} aria-controls="assistant-sidebar" onClick={() => setDrawer(true)}>Menu</button>
          <h1>SupercarDash AI</h1>
          {conversation ? <span>{conversation.datasetRevision.classification === "SAMPLE" ? "Demo" : "Company"} · {conversation.datasetRevision.name}</span>
            : <button className="assistant-secondary" type="button" disabled={busy} aria-label={demo ? "Switch to company mode" : "Switch to demo mode"} onClick={() => { setDemoMode(!demo); setDatasetId(""); }}>
              {demo ? "Demo catalog" : selectedDataset ? `Company catalog · ${selectedDataset.name}` : "Company mode"}
            </button>}
        </header>
        <div className="assistant-transcript" ref={transcript} onScroll={(event) => {
          const area = event.currentTarget;
          setAwayFromBottom(area.scrollHeight - area.scrollTop - area.clientHeight > 96);
        }}>
          <div className="assistant-thread">
            {!conversation && !submitted && <section className="assistant-welcome">
              <p className="developer-kicker">Parts retailer playground</p>
              <h2>How can I help?</h2>
              <p>Find parts, check fitment and stock, or identify a vehicle.</p>
              <PlaygroundProfiles />
              {demo && <div className="assistant-quick-replies" aria-label="Example inquiries">
                {(selectedDataset?.classification === "SAMPLE" && !isAutomotiveDemoSource(selectedDataset.sourceReference) && demoMode !== true
                  ? [{ label: "Check sample stock", prompt: "Do you have two of SAMPLE-001?" }]
                  : [
                    { label: "Build a parts basket", prompt: automotiveDemoPrompts[0] },
                    { label: "Find replacement parts", prompt: "What engine air filter fits a 2018 Ferrari 488 GTB?" },
                    { label: "Check part compatibility", prompt: automotiveDemoPrompts[7] },
                  ]).map(({ label, prompt }) =>
                  <button key={label} className="assistant-secondary" type="button" onClick={() => { setMessage(prompt); composer.current?.focus(); }}>{label}</button>)}
              </div>}
              {demo ? <Link href="/developers/data">Test with company data</Link>
                : !selectedDataset && <Link href="/developers/data">Connect an approved company catalog</Link>}
            </section>}
            {conversation?.turns.map(({ message, result }) => (
              <div className="assistant-turn" key={result.runId}>
                <p className="assistant-user-message">{message}</p>
                <article className="assistant-answer">
                  <strong>{authoritativeOutcome(result) || result.summary || (result.decisionState === "NEEDS_CLARIFICATION" ? "Customer detail needed" : result.decisionState === "READY_FOR_APPROVAL" || result.qualification?.fitmentSupported || (result.task === "CHECK_STOCK" && !result.decisionState) ? "Options ready" : result.decisionState ? "Specialist review needed" : result.task ? taskOptions[result.task] : result.executionState === "FAILED" ? "This inquiry could not be completed." : "Inquiry saved")}</strong>
                  {result.runId === last?.runId && (result.component || result.qualification?.position || result.qualification?.configuration) && <p className="developer-muted">{[
                    result.component, result.qualification?.position, result.qualification?.configuration ? `Supplied configuration: ${result.qualification.configuration}` : null,
                  ].filter(Boolean).join(" · ")}</p>}
                  {result.solution && <PartsSolutionView solution={result.solution} onReply={result.runId === last?.runId ? (value) => { setMessage(value); composer.current?.focus(); } : undefined} />}
                  {result.productReference && <p>Part {result.productReference}{result.qualification?.requestedQuantity ? ` · ${result.qualification.requestedQuantity} units requested` : ""}</p>}
                  {result.productReference && <StockSummary stock={result.qualification?.stock} />}
                  {!result.solution && !result.productReference && Boolean(result.qualification?.applications.length) && <ul className="assistant-result-products">
                    {[...new Map(result.qualification?.applications.map((application) => [application.productReference, application])).values()].map((application) =>
                      <li key={application.productReference}><strong>{application.productReference}</strong>{application.productType && <span>{application.productType}</span>}{application.requiredConfiguration && <span>{application.requiredConfiguration}</span>}</li>)}
                  </ul>}
                  {result.qualification?.proposedAction && <p>{result.qualification.proposedAction.quantity} packages supply {result.qualification.proposedAction.suppliedUnits} units. Human review is required.</p>}
                  {[...result.reasons, ...result.questions].filter((text) => text !== authoritativeOutcome(result)).map((text, index) => <p key={index}>{text}</p>)}
                  {!result.solution && result.runId === last?.runId && clarifying && <ClarificationChoices result={result} onChoose={(choice) => {
                    setMessage(choice);
                    composer.current?.focus();
                  }} />}
                  {(result.solution || result.evidenceReferences.length > 0 || result.qualification?.stock) && <button className="assistant-secondary" type="button" onClick={() => setEvidence(result)}>View evidence</button>}
                  {!result.solution && result.runId === last?.runId && result.executionState === "COMPLETED" && <ReplyDraft
                    draft={createAdviserReply(result, conversation.datasetRevision.classification === "SAMPLE")}
                  />}
                </article>
              </div>
            ))}
            {submitted && <div className="assistant-turn"><p className="assistant-user-message">{submitted}</p><p className="assistant-answer" role="status">Analyzing inquiry…</p></div>}
            {conversation && last?.executionState === "COMPLETED" && <div className="assistant-quick-replies">
              <Link href={`/developers/results?${new URLSearchParams({ organizationId, mode: conversation.datasetRevision.classification === "SAMPLE" ? "demo" : "company" })}`}>Review results</Link><Link href="/developers/api#parts-enquiries">Integrate through the API</Link>
            </div>}
          </div>
        </div>
        {awayFromBottom && <button className="assistant-jump" type="button" onClick={() => setAwayFromBottom(false)}>Jump to latest</button>}
        <form className="assistant-composer" onSubmit={submit}>
          {error && <p className="developer-warning" role="alert">{error}</p>}
          {!conversation && <AssistantVehicleSelector vehicle={selectedVehicle} onChange={setSelectedVehicle} disabled={busy} />}
          {conversation && conversation.vehicle.mode !== "PRODUCT" && <p className="assistant-vehicle-saved">
            <span aria-hidden="true">🚗</span> {conversation.vehicle.mode === "MODEL" ? vehicleLabel(conversation.vehicle)
              : conversation.vehicle.identity ? vehicleLabel(conversation.vehicle.identity) : `VIN ending ${conversation.vehicle.vin.slice(-6)}`}
          </p>}
          <div
            className="assistant-input"
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("Files")) event.preventDefault();
            }}
            onDrop={(event) => {
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              void addNote(event.dataTransfer.files);
            }}
          >
            <textarea ref={composer} aria-label={clarifying ? "Your clarification" : "Ask about a part"} placeholder={clarifying ? "Paste the customer’s reply…" : "Paste a customer’s inquiry, VIN, or part number."} value={message} required maxLength={last ? 500 : 1000} onChange={(event) => setMessage(event.target.value)} onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
            <button aria-label="Submit inquiry" type="submit" disabled={busy || !message.trim() || (!conversation && !selectedDatasetId && !demo)}>Send</button>
          </div>
          <label className="assistant-note-input">
            Add a .txt note or drop it into the inquiry
            <input
              type="file"
              accept=".txt,text/plain"
              disabled={busy}
              onChange={(event) => {
                if (event.target.files?.length) void addNote(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          <p className="assistant-note-status" role="status">{noteStatus}</p>
        </form>
      </section>
      {evidence && conversation && <aside className="assistant-evidence" aria-label="Inquiry evidence">
        <div className="assistant-brand"><h2>Evidence</h2><button type="button" aria-label="Close evidence" onClick={() => setEvidence(null)}>Close</button></div>
        <p><strong>{conversation.datasetRevision.name}</strong></p>
        <p>{conversation.datasetRevision.sourceReference}</p>
        {evidence.solution ? <>
          <p>{[evidence.solution.vehicle.year, evidence.solution.vehicle.make, evidence.solution.vehicle.model].filter(Boolean).join(" ")}</p>
          {evidence.solution.requirements.map(requirement => <section key={requirement.component}>
            <h3>{requirement.component}</h3>
            {requirement.candidates.map(candidate => <div key={candidate.reference} className="assistant-evidence-candidate">
              <strong>{candidate.reference}</strong><p>{fitmentLabels[candidate.fitment.status]}</p>
              {candidate.fitment.conditions.length > 0 && <p>{candidate.fitment.conditions.join(" · ")}</p>}
              {candidate.fitment.evidence.length > 0 && <EvidenceDetails title="Application records" rows={candidate.fitment.evidence.map((ref,i)=>({label:`Record ${i+1}`,value:ref}))}/>}
            </div>)}
          </section>)}
        </> : evidence.qualification?.applications.map((application, index) => <section key={index}>
          <h3>{application.productReference}</h3>
          {application.requiredConfiguration && <p>{application.requiredConfiguration}</p>}
          {application.evidenceReference && <p>{application.evidenceReference}</p>}
        </section>)}
        <EvidenceDetails title="Source and revision" rows={[
          {label:"Catalog",value:conversation.datasetRevision.name},
          {label:"Revision",value:conversation.datasetRevision.id},
          {label:"Basis",value:conversation.datasetRevision.classification === "SAMPLE" ? "Machine evaluation of synthetic catalog records." : "Machine evaluation of the authorized company catalog."},
        ]}/>
        {evidence.qualification?.stock && <section>
          <h3>Recorded inventory</h3>
          <p>{evidence.qualification.stock.availableQuantity ?? "Unknown"} packages recorded · {evidence.qualification.stock.unitsPerPackage ?? "Unknown"} units per package</p>
          {evidence.qualification.stock.checkedAt && <p>Checked {new Date(evidence.qualification.stock.checkedAt).toLocaleString()}</p>}
          {typeof evidence.qualification.stock.unitPriceMinor === "number" && <p>{formatRecordedPrice(evidence.qualification.stock.unitPriceMinor, evidence.qualification.stock.currency)} per package</p>}
          {typeof evidence.qualification.stock.deliveryDays === "number" && <p>Delivery estimate: {evidence.qualification.stock.deliveryDays} days</p>}
          {evidence.decisionState === "INVENTORY_REFRESH_REQUIRED" && <p>Refresh inventory before quoting.</p>}
        </section>}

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

function authoritativeOutcome(result: Result) {
  if (result.solution || result.task || !result.decisionState) return null;
  switch (result.decisionState) {
    case "UNSUPPORTED": return result.reasons[0] ?? "There is insufficient application evidence to recommend a part.";
    case "NEEDS_CLARIFICATION": return result.questions[0] ?? "More information is required to check this application.";
    case "READY_FOR_APPROVAL": return "The evidence supports a proposal for human review.";
    case "UNAVAILABLE": return "Recorded availability cannot cover the request.";
    case "INVENTORY_REFRESH_REQUIRED": return "The inventory needs to be rechecked.";
    default: return null;
  }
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
    {typeof stock.unitPriceMinor === "number" && ` · ${formatRecordedPrice(stock.unitPriceMinor, stock.currency)} per package`}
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
