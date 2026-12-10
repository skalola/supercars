import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import Link from "next/link";
import { auth } from "@/auth";
import { listEnquiryReviews, listEnquiryReviewWorkspaces } from "@/lib/enterprise/enquiry-reviews";
import { submitEnquiryAssessment } from "./assess";

export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ organizationId?: string; review?: string; mode?: string }> }) {
  const { organizationId, review, mode: requestedMode } = await searchParams;
  const session = await auth();
  const memberships = session?.user?.id ? await listEnquiryReviewWorkspaces(session.user.id) : [];
  const org = memberships.find(({ organization }) => organization.id === organizationId)?.organization ?? memberships[0]?.organization;
  const mode = requestedMode === "demo" ? "demo" : "company";
  const runs = session?.user?.id && org ? await listEnquiryReviews(session.user.id, org.id, mode === "demo" ? "SAMPLE" : "CUSTOMER") ?? [] : [];
  const completed = runs.filter((run) => run.executionState === "COMPLETED");
  const reviewed = completed.filter((run) => run.assessment);
  const correct = reviewed.filter((run) => run.assessment?.rating === "CORRECT");
  const correctResolutions = correct.filter((run) => run.decisionState === "READY_FOR_APPROVAL").length;
  return <main className="developer-main">
    <DeveloperPageHeading eyebrow="Developer workspace" title="Results" description="Review inquiry decisions and evaluate a pilot." />
    {org && <section className="developer-console">
      <h2>{org.name}</h2>
      <nav className="developer-actions" aria-label="Results dataset">
        {(["company", "demo"] as const).map((source) => <Link key={source} aria-current={mode === source ? "page" : undefined}
          href={`/developers/results?${new URLSearchParams({ organizationId: org.id, mode: source })}`}>{source === "company" ? "Company results" : "Demo results"}</Link>)}
      </nav>
      {memberships.length > 1 && <form className="developer-panel" method="get">
        <input type="hidden" name="mode" value={mode} />
        <label>Workspace<select name="organizationId" defaultValue={org.id}>{memberships.map(({ organization }) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label>
        <button type="submit">View results</button>
      </form>}
      {review === "saved" && <p role="status" className="developer-success">Assessment saved.</p>}
      {review && review !== "saved" && <p role="alert" className="developer-warning">The assessment could not be saved.</p>}
      <p className="developer-muted">Latest {runs.length} runs · {completed.length} completed · {reviewed.length} of {completed.length} completed runs reviewed.</p>
      {reviewed.length > 0 && <p className="developer-muted">{correctResolutions} correct resolutions · {correct.length - correctResolutions} correct clarifications or abstentions · {reviewed.filter((run) => run.assessment?.rating === "INCORRECT").length} incorrect · {reviewed.filter((run) => run.assessment?.rating === "NOT_ASSESSABLE").length} not assessable.</p>}
      {completed.length > 0 && <p className="developer-muted">{completed.filter((run) => run.evidence.length > 0).length} with recorded evidence · {completed.filter((run) => run.decisionState === "NEEDS_CLARIFICATION").length} needed clarification · {completed.filter((run) => run.decisionState === "UNSUPPORTED").length} unsupported.</p>}
      {runs.length === 0 && <p>No saved inquiry runs yet. <Link href="/developers/assistant">Open Assistant</Link></p>}
      <div className="developer-case-reviews">{runs.map((run) => <section key={run.id}>
        <h3>{run.message ?? "Parts inquiry"}</h3>
        <p>{label(run.decisionState ?? run.executionState)}</p>
        {run.summary && <p>{run.summary}</p>}
        {run.product && <p>Candidate: {run.product}</p>}
        {run.vehicle && <p>Vehicle: {run.vehicle.mode === "VIN" ? "VIN inquiry" : [run.vehicle.year, run.vehicle.make, run.vehicle.model, run.vehicle.variant].filter((part) => typeof part === "string" || typeof part === "number").join(" ")}</p>}
        {run.dataset && <p>Dataset: {run.dataset.name} · {run.dataset.classification === "SAMPLE" ? "Sample" : "Private"} · {run.dataset.sourceReference}</p>}
        <details>
          <summary>Evidence and run details</summary>
          {run.dataset && <p>Revision: {run.dataset.id}</p>}
          {run.evidence.length > 0 ? <ul>{run.evidence.map((reference) => <li key={reference}>{reference}</li>)}</ul> : <p>No evidence references recorded.</p>}
          {[...new Set([...run.reasons, ...run.questions, ...run.unresolved])].map((text) => <p key={text}>{text}</p>)}
          <p>{run.usage.durationMs === null ? "Duration unknown" : `${run.usage.durationMs} ms`} · {run.usage.tokens === null ? "Usage unknown" : `${run.usage.tokens} tokens`} · {run.usage.costMicros === null ? "Cost unknown" : `Estimated cost: ${(run.usage.costMicros / 1_000_000).toFixed(6)} USD`}</p>
          <p>Downstream outcome: {run.downstreamOutcome ? label(run.downstreamOutcome) : "None recorded"}</p>
          {run.conversationId && <Link href={`/developers/assistant?${new URLSearchParams({ organizationId: org.id, conversationId: run.conversationId })}`}>Open conversation</Link>}
        </details>
        {run.executionState === "COMPLETED" && <form className="developer-panel" action={submitEnquiryAssessment}>
          <input type="hidden" name="organizationId" value={org.id} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="runId" value={run.id} />
          <label>Assessment<select required name="rating" defaultValue={run.assessment?.rating ?? ""}><option value="" disabled>Select an assessment</option><option value="CORRECT">Correct</option><option value="INCORRECT">Incorrect</option><option value="NOT_ASSESSABLE">Not assessable</option></select></label>
          <label>Explanation or correction <textarea name="note" maxLength={500} defaultValue={run.assessment?.note ?? ""} /></label>
          <button type="submit">Save assessment</button>
        </form>}
      </section>)}</div>
    </section>}
    <div className="developer-card-grid">
      <article className="developer-card"><h2>Inquiry decisions</h2><Link href="/developers/assistant">Open saved conversations</Link></article>
      <article className="developer-card"><h2>Evaluation</h2><Link href="/developers/evaluate">Compare API results</Link></article>
      <article className="developer-card"><h2>Pilots</h2><Link href="/developers/pilots">Open pilot tools</Link></article>
    </div>
  </main>;
}

function label(value: string) {
  const text = value.toLowerCase().replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
