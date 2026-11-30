"use client";

import { useState } from "react";
import type { PartnerImportPreview } from "@/modules/demand-recovery/domain/partner-import";
import type { RecoveryCasePreview } from "@/modules/demand-recovery/domain/recovery-case-planner";

type SavedCase = { id: string; requestReference: string; updatedAt: string; status: RecoveryCasePreview["status"] | "APPROVED" | "REJECTED" | "INTERNAL_DRAFT" | "RELEASE_AUTHORIZED" | "HANDOFF_READY" | "CANCELLED" | "EXPIRED" | `OUTCOME_${string}` };
type PilotCohortMetrics = { cases: number; outcomes: number; purchased: number; installed: number; returned: number; incorrectFitment: number; purchaseRate: number | null; observedFitmentSuccessRate: number | null; completedContributionPer1000: { currency: string; amountMinor: number }[] };
type PilotMetrics = { periodDays: number; casesCreated: number; approved: number; rejected: number; decisionsRecorded: number; averageReviewMinutes: number | null; outcomesRecorded: number; purchased: number; installed: number; returned: number; incorrectFitment: number; unresolved: number; observedFitmentSuccessRate: number | null; attributedRevenue: { currency: string; amountMinor: number }[]; controlledComparison: { status: string; minimumCompletedOutcomesPerCohort: number; baseline: PilotCohortMetrics; assisted: PilotCohortMetrics; causalClaim: "NOT_ESTABLISHED" } };

export function PartnerImportPreview({ organizationId, canApprove, initialCases }: { organizationId: string; canApprove: boolean; initialCases: SavedCase[] }) {
  const [result, setResult] = useState<(PartnerImportPreview & { cases: RecoveryCasePreview[] }) | { error: string } | null>(null);
  const [payload, setPayload] = useState<Record<string, unknown> | null>(null);
  const [savedCases, setSavedCases] = useState<SavedCase[]>(initialCases);
  const [metrics, setMetrics] = useState<PilotMetrics | null>(null);
  const [agentRun, setAgentRun] = useState<Record<string, unknown> | null>(null);
  const [clarificationAnswer, setClarificationAnswer] = useState("");
  const [enquiry, setEnquiry] = useState("");
  const [vehicle, setVehicle] = useState({ vin: "", make: "", model: "", year: "" });
  const [loading, setLoading] = useState(false);

  async function preview(file: File | undefined) {
    if (!file) return;
    setLoading(true);
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      setPayload(parsed);
      setSavedCases([]);
      const response = await fetch("/api/account/enterprise-import-preview", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...parsed, organizationId }) });
      setResult(await response.json());
    } catch { setResult({ error: "Select a valid JSON import file." }); }
    finally { setLoading(false); }
  }

  async function saveCases() {
    if (!payload) return;
    setLoading(true);
    try {
      const response = await fetch("/api/account/enterprise-recovery-cases", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...payload, organizationId }) });
      const data = await response.json() as { cases?: SavedCase[]; error?: string };
      if (!response.ok || !data.cases) setResult({ error: data.error ?? "Cases could not be saved." });
      else setSavedCases(data.cases);
    } finally { setLoading(false); }
  }

  async function runAgent() {
    if (!payload) return;
    setLoading(true);
    try {
      const response = await fetch("/api/account/enterprise-recovery-agent-runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, idempotencyKey: crypto.randomUUID(), source: payload }) });
      const data = await response.json() as Record<string, unknown>;
      setAgentRun(data);
      if (!response.ok) setResult({ error: typeof data.error === "string" ? data.error : "The bounded agent run could not be completed." });
      else if (typeof data.result === "object" && data.result) {
        const result = data.result as { cases?: SavedCase[] };
        if (result.cases) setSavedCases(result.cases);
      }
    } finally { setLoading(false); }
  }

  async function analyzeEnquiry() {
    if (!enquiry.trim() || (!vehicle.vin.trim() && !(vehicle.make.trim() && vehicle.model.trim()))) return;
    const source = { version: "1.0.0", records: [{ kind: "UNRESOLVED_REQUEST", externalId: crypto.randomUUID(), requestText: enquiry.trim(), ...(vehicle.vin.trim() ? { vin: vehicle.vin.trim().toUpperCase() } : {}), ...(vehicle.make.trim() ? { make: vehicle.make.trim() } : {}), ...(vehicle.model.trim() ? { model: vehicle.model.trim() } : {}), ...(vehicle.year && Number.isInteger(Number(vehicle.year)) ? { year: Number(vehicle.year) } : {}) }] };
    setPayload(source);
    setLoading(true);
    try {
      const response = await fetch("/api/account/enterprise-recovery-agent-runs", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, idempotencyKey: crypto.randomUUID(), source }) });
      const data = await response.json() as Record<string, unknown>;
      setAgentRun(data);
      if (!response.ok) setResult({ error: typeof data.error === "string" ? data.error : "The enquiry could not be analyzed." });
      else {
        const result = data.result as { cases?: SavedCase[] } | undefined;
        if (result?.cases) setSavedCases(result.cases);
      }
    } finally { setLoading(false); }
  }

  async function resumeAgent() {
    if (!agentRun || typeof agentRun.id !== "string" || !clarificationAnswer.trim()) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-agent-runs/${agentRun.id}/resume`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, idempotencyKey: crypto.randomUUID(), answer: clarificationAnswer }) });
      const data = await response.json() as Record<string, unknown>;
      setAgentRun(data);
      if (!response.ok) setResult({ error: typeof data.error === "string" ? data.error : "The clarification could not be processed." });
      else {
        setClarificationAnswer("");
        const result = data.result as { cases?: SavedCase[] } | undefined;
        if (result?.cases) setSavedCases(result.cases);
      }
    } finally { setLoading(false); }
  }

  async function decide(item: SavedCase, decision: "APPROVED" | "REJECTED") {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-cases/${item.id}/approval`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, decision }) });
      if (response.ok) setSavedCases((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: decision } : entry));
      else setResult({ error: (await response.json() as { error?: string }).error ?? "Decision could not be recorded." });
    } finally { setLoading(false); }
  }

  async function recordOutcome(item: SavedCase, outcome: "PURCHASED" | "INSTALLED" | "RETURNED" | "INCORRECT_FITMENT" | "UNRESOLVED") {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-cases/${item.id}/outcome`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, outcome }) });
      if (response.ok) setSavedCases((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: `OUTCOME_${outcome}` } : entry));
      else setResult({ error: (await response.json() as { error?: string }).error ?? "Outcome could not be recorded." });
    } finally { setLoading(false); }
  }

  async function prepareDraft(item: SavedCase) {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-cases/${item.id}/draft`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId }) });
      if (response.ok) setSavedCases((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "INTERNAL_DRAFT" } : entry));
      else setResult({ error: (await response.json() as { error?: string }).error ?? "Internal draft could not be prepared." });
    } finally { setLoading(false); }
  }

  async function decideDraft(item: SavedCase, decision: "AUTHORIZE_RELEASE" | "CANCEL") {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-cases/${item.id}/draft-decision`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, decision, idempotencyKey: crypto.randomUUID() }) });
      if (response.ok) setSavedCases((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: decision === "AUTHORIZE_RELEASE" ? "RELEASE_AUTHORIZED" : "CANCELLED" } : entry));
      else setResult({ error: (await response.json() as { error?: string }).error ?? "Draft decision could not be recorded." });
    } finally { setLoading(false); }
  }

  async function createManualHandoff(item: SavedCase) {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-cases/${item.id}/manual-handoff`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ organizationId, idempotencyKey: `handoff:${item.id}` }) });
      const data = await response.json() as { artifact?: Record<string, unknown>; error?: string };
      if (!response.ok || !data.artifact) setResult({ error: data.error ?? "Manual handoff package could not be created." });
      else {
        downloadJson(data.artifact, `supercardash-recovery-${item.requestReference}.json`);
        setSavedCases((current) => current.map((entry) => entry.id === item.id ? { ...entry, status: "HANDOFF_READY" } : entry));
      }
    } finally { setLoading(false); }
  }

  async function loadMetrics(period: "7d" | "30d" | "90d") {
    setLoading(true);
    try {
      const response = await fetch(`/api/account/enterprise-recovery-metrics?organizationId=${encodeURIComponent(organizationId)}&period=${period}`);
      if (response.ok) setMetrics(await response.json() as PilotMetrics);
      else setResult({ error: (await response.json() as { error?: string }).error ?? "Metrics could not be loaded." });
    } finally { setLoading(false); }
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
    <h3>Analyze a parts enquiry</h3>
    <p className="developer-muted">Live analysis runs only when you submit. Fitment, inventory and approval checks remain deterministic.</p>
    <label>Parts enquiry<textarea maxLength={1000} value={enquiry} onChange={(event) => setEnquiry(event.target.value)} placeholder="I need two engine air filters for my 2008 Ferrari F430 with the factory airbox." /></label>
    <fieldset className="developer-vehicle-fields">
      <legend>Vehicle details</legend>
      <label>VIN<input maxLength={17} value={vehicle.vin} onChange={(event) => setVehicle((current) => ({ ...current, vin: event.target.value }))} /></label>
      <label>Make<input maxLength={100} value={vehicle.make} onChange={(event) => setVehicle((current) => ({ ...current, make: event.target.value }))} /></label>
      <label>Model<input maxLength={140} value={vehicle.model} onChange={(event) => setVehicle((current) => ({ ...current, model: event.target.value }))} /></label>
      <label>Year<input inputMode="numeric" maxLength={4} value={vehicle.year} onChange={(event) => setVehicle((current) => ({ ...current, year: event.target.value.replace(/\D/g, "") }))} /></label>
    </fieldset>
    <button type="button" disabled={loading || !enquiry.trim() || (!vehicle.vin.trim() && !(vehicle.make.trim() && vehicle.model.trim()))} onClick={() => void analyzeEnquiry()}>{loading ? "Analyzing…" : "Analyze enquiry"}</button>
    <hr />
    <h3>Partner data dry run</h3>
    <p className="developer-muted">Validate up to 100 records before integration. Previewing does not store records or run actions.</p>
    <button type="button" onClick={downloadTemplate}>Download template</button>
    <label>JSON import file<input type="file" accept="application/json,.json" disabled={loading} onChange={(event) => void preview(event.target.files?.[0])} /></label>
    {result && "valid" in result && result.valid && result.cases.length > 0 && <p className="developer-case-actions"><button type="button" disabled={loading} onClick={() => void saveCases()}>{loading ? "Working…" : "Save review cases"}</button><button type="button" disabled={loading} onClick={() => void runAgent()}>Run bounded AI interpretation</button></p>}
    {agentRun && <p className={agentRun.error ? "developer-warning" : "developer-success"}>{agentRun.error ? `Agent unavailable: ${String(agentRun.error).toLowerCase().replaceAll("_", " ")}.` : "Agent interpretation completed. Deterministic checks ran and external execution remains blocked."}</p>}
    {agentRun && !agentRun.error && <AgentRunResult run={agentRun} answer={clarificationAnswer} setAnswer={setClarificationAnswer} resume={resumeAgent} loading={loading} />}
    {savedCases.length > 0 && <p className="developer-success">{savedCases.length} organization-isolated review case{savedCases.length === 1 ? "" : "s"}. External execution remains blocked.</p>}
    {savedCases.length > 0 && <div className="developer-case-reviews">{savedCases.map((item) => <section key={item.id}>
      <strong>{item.requestReference}</strong><span>{item.status.toLowerCase().replaceAll("_", " ")}</span>
      {item.status === "READY_FOR_APPROVAL" && canApprove && <p className="developer-case-actions"><button type="button" disabled={loading} onClick={() => void decide(item, "APPROVED")}>Approve draft preparation</button><button type="button" disabled={loading} onClick={() => void decide(item, "REJECTED")}>Reject</button></p>}
      {item.status === "READY_FOR_APPROVAL" && !canApprove && <p className="developer-muted">An organization owner, administrator, or approver must decide this case.</p>}
      {(item.status === "APPROVED" || item.status === "INTERNAL_DRAFT" || item.status === "RELEASE_AUTHORIZED") && canApprove && <p className="developer-case-actions">{item.status === "APPROVED" && <button type="button" disabled={loading} onClick={() => void prepareDraft(item)}>Prepare internal draft</button>}{item.status === "INTERNAL_DRAFT" && <button type="button" disabled={loading} onClick={() => void decideDraft(item, "AUTHORIZE_RELEASE")}>Authorize release</button>}{item.status === "RELEASE_AUTHORIZED" && <button type="button" disabled={loading} onClick={() => void createManualHandoff(item)}>Create manual handoff</button>}{(item.status === "INTERNAL_DRAFT" || item.status === "RELEASE_AUTHORIZED") && <button type="button" disabled={loading} onClick={() => void decideDraft(item, "CANCEL")}>Cancel draft</button>}<OutcomeButtons item={item} loading={loading} recordOutcome={recordOutcome} /></p>}
      {item.status === "INTERNAL_DRAFT" && <p className="developer-warning">Internal draft prepared. Sending, ordering, reservation, and external execution remain blocked.</p>}
      {item.status === "RELEASE_AUTHORIZED" && <p className="developer-warning">Release is internally authorized, but customer delivery and all external execution remain disabled.</p>}
      {item.status === "HANDOFF_READY" && <p className="developer-warning">Manual handoff package created and audited. It has not been delivered, sent, ordered, reserved, or paid.</p>}
      {item.status === "HANDOFF_READY" && canApprove && <p className="developer-case-actions"><OutcomeButtons item={item} loading={loading} recordOutcome={recordOutcome} /></p>}
    </section>)}</div>}
    <section className="developer-pilot-metrics"><h4>Pilot measurement</h4><p className="developer-muted">Loaded only on request. Outcomes and cohorts are partner-reported; external execution remains blocked.</p><div className="developer-case-actions"><button type="button" disabled={loading} onClick={() => void loadMetrics("7d")}>7 days</button><button type="button" disabled={loading} onClick={() => void loadMetrics("30d")}>30 days</button><button type="button" disabled={loading} onClick={() => void loadMetrics("90d")}>90 days</button></div>{metrics && <><dl><div><dt>Cases</dt><dd>{metrics.casesCreated}</dd></div><div><dt>Approved</dt><dd>{metrics.approved}</dd></div><div><dt>Outcomes</dt><dd>{metrics.outcomesRecorded}</dd></div><div><dt>Installed</dt><dd>{metrics.installed}</dd></div><div><dt>Returned</dt><dd>{metrics.returned}</dd></div><div><dt>Incorrect fitment</dt><dd>{metrics.incorrectFitment}</dd></div><div><dt>Fitment success</dt><dd>{formatRate(metrics.observedFitmentSuccessRate)}</dd></div><div><dt>Avg. review</dt><dd>{formatMinutes(metrics.averageReviewMinutes)}</dd></div></dl><p className="developer-muted">Baseline: {metrics.controlledComparison.baseline.cases} cases / {metrics.controlledComparison.baseline.outcomes} outcomes / {metrics.controlledComparison.baseline.incorrectFitment} incorrect fitment. Assisted: {metrics.controlledComparison.assisted.cases} cases / {metrics.controlledComparison.assisted.outcomes} outcomes / {metrics.controlledComparison.assisted.incorrectFitment} incorrect fitment.</p><p className="developer-warning">Observed fitment success uses only installed and explicitly incorrect-fitment outcomes. Comparison: {metrics.controlledComparison.status.toLowerCase().replaceAll("_", " ")}. Causality is not established.</p></>}</section>
    {result && "cases" in result && result.cases.length > 0 && <div className="developer-case-reviews">{result.cases.map((item) => <section key={item.requestReference}>
      <strong>{item.requestReference}</strong><span>{item.status.toLowerCase().replaceAll("_", " ")}</span>
      <p>{item.reasons[0]}</p>
      {item.questions[0] && <p><b>Clarification:</b> {item.questions[0]}</p>}
      {item.proposedAction && <p className="developer-warning">Proposed: prepare a {item.proposedAction.quantity}-package draft covering {item.proposedAction.suppliedUnits} units for {item.proposedAction.requestedUnits} requested. Human approval required; execution is blocked.</p>}
    </section>)}</div>}
    {result && <details><summary>Technical preview</summary><pre>{JSON.stringify(result, null, 2)}</pre></details>}
  </article>;
}

function AgentRunResult({ run, answer, setAnswer, resume, loading }: { run: Record<string, unknown>; answer: string; setAnswer: (value: string) => void; resume: () => Promise<void>; loading: boolean }) {
  const interpretation = isObject(run.interpretation) ? run.interpretation : {};
  const result = isObject(run.result) ? run.result : {};
  const cases = Array.isArray(result.cases) ? result.cases.filter(isObject) : [];
  const current = cases[0];
  const questions = current && Array.isArray(current.questions) ? current.questions.map(String) : [];
  const evidence = Array.isArray(interpretation.evidenceReferences) ? interpretation.evidenceReferences.map(String) : [];
  const unresolved = Array.isArray(interpretation.unresolvedConditions) ? interpretation.unresolvedConditions.map(String) : [];
  return <section className="developer-case-reviews"><section>
    <strong>{String(interpretation.requestedComponent ?? "Component needs clarification")}</strong><span>{current ? String(current.status).toLowerCase().replaceAll("_", " ") : "review required"}</span>
    <p>{String(interpretation.explanation ?? "The agent returned a bounded interpretation for deterministic review.")}</p>
    {Boolean(current?.productReference) && <p><b>Candidate:</b> {String(current?.productReference)}</p>}
    {evidence.length > 0 && <p><b>Evidence:</b> {evidence.join(", ")}</p>}
    {unresolved.length > 0 && <p><b>Unresolved:</b> {unresolved.join("; ")}</p>}
    {questions.length > 0 && <label>{questions[0]}<textarea maxLength={500} value={answer} onChange={(event) => setAnswer(event.target.value)} /><button type="button" disabled={loading || !answer.trim()} onClick={() => void resume()}>Submit clarification</button></label>}
  </section></section>;
}

type RecordableOutcome = "PURCHASED" | "INSTALLED" | "RETURNED" | "INCORRECT_FITMENT" | "UNRESOLVED";

function OutcomeButtons({ item, loading, recordOutcome }: { item: SavedCase; loading: boolean; recordOutcome: (item: SavedCase, outcome: RecordableOutcome) => Promise<void> }) {
  return <>{(["PURCHASED", "INSTALLED", "RETURNED", "INCORRECT_FITMENT", "UNRESOLVED"] as const).map((outcome) => <button key={outcome} type="button" disabled={loading} onClick={() => void recordOutcome(item, outcome)}>Record {outcome.toLowerCase().replaceAll("_", " ")}</button>)}</>;
}

function formatRate(value: number | null) {
  return value === null ? "—" : `${Math.round(value * 100)}%`;
}

function formatMinutes(value: number | null) {
  return value === null ? "—" : value < 60 ? `${Math.round(value)}m` : `${(value / 60).toFixed(1)}h`;
}

function isObject(value: unknown): value is Record<string, unknown> { return Boolean(value && typeof value === "object" && !Array.isArray(value)); }

function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function buildImportTemplate() {
  const timestamp = new Date().toISOString();
  return { version: "1.0.0", records: [
    { kind: "UNRESOLVED_REQUEST", externalId: "request-001", requestText: "Customer needs two replacement engine air filters; current intake configuration is unknown.", requestedComponent: "engine air filter", quantity: 2, vin: "ZFFEW59A080159742", make: "Ferrari", model: "F430", year: 2008, currentConfiguration: "Factory airbox installed", pilotCohort: "ASSISTED", objective: "Prepare a reviewable quote" },
    { kind: "APPLICATION", externalId: "application-001", productReference: "partner-product-001", component: "engine air filter", make: "Ferrari", model: "F430", yearStart: 2008, yearEnd: 2008, requiredConfiguration: "Factory airbox installed", evidenceReference: "partner-reviewed-application-001" },
    { kind: "INVENTORY", externalId: "inventory-001", productReference: "partner-product-001", availableQuantity: 2, unitsPerPackage: 1, deliveryDays: 3, unitPriceMinor: 12900, currency: "USD", checkedAt: timestamp },
    { kind: "OUTCOME", externalId: "outcome-001", requestReference: "request-001", outcome: "UNRESOLVED", occurredAt: timestamp },
  ] };
}
