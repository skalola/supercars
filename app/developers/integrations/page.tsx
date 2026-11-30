import Link from "next/link";
import { auth } from "@/auth";
import { getIntegrationConsole } from "@/lib/enterprise/integration-console";
import { PartnerImportPreview } from "@/components/developers/PartnerImportPreview";
import { RecoveryPilotProtocol } from "@/components/developers/RecoveryPilotProtocol";
import { canApproveRecoveryCase } from "@/modules/demand-recovery/domain/recovery-approval-policy";

export const dynamic = "force-dynamic";

export default async function IntegrationCenterPage() {
  const session = await auth();
  if (!session?.user?.id) return <main className="developer-main"><section className="developer-heading"><p className="developer-kicker">Integration center</p><h1>Sign in to inspect integrations.</h1><a className="developer-primary" href="https://supercardash.com/login">Sign in on SupercarDash</a></section></main>;
  const memberships = await getIntegrationConsole(session.user.id);
  if (!memberships.length) return <main className="developer-main"><section className="developer-heading"><p className="developer-kicker">Integration center</p><h1>No developer organization is assigned.</h1><p>Integration adapters are administrator-configured and stay disabled until validated.</p><Link href="/developers/docs">Read the integration contract</Link></section></main>;
  return (
    <main className="developer-main">
      <section className="developer-heading"><p className="developer-kicker">Integration center</p><h1>Bounded runs, explicit checkpoints, validated delivery.</h1><p>Adapters and webhook endpoints are administrator-configured. Secrets are never displayed, and no workflow runs until its validation state is active.</p></section>
      {memberships.map(({ role, organization }) => <section className="developer-console" key={organization.id}>
        <header><div><p className="developer-kicker">{role}</p><h2>{organization.name}</h2></div><span>{organization.integrationAdapters.length} adapters</span></header>
        <div className="developer-card-grid">
          <RecoveryPilotProtocol organizationId={organization.id} canManage={canApproveRecoveryCase(role)} initialProtocol={organization.recoveryPilotProtocol ? { ...organization.recoveryPilotProtocol, startsAt: organization.recoveryPilotProtocol.startsAt.toISOString().slice(0, 10), endsAt: organization.recoveryPilotProtocol.endsAt.toISOString().slice(0, 10) } : null} />
          <PartnerImportPreview organizationId={organization.id} canApprove={canApproveRecoveryCase(role)} initialCases={organization.recoveryCases.map((item) => ({ id: item.id, requestReference: item.requestReference, updatedAt: item.updatedAt.toISOString(), status: (item.outcome ? `OUTCOME_${item.outcome.outcome}` : item.draftQuote ? (item.draftQuote.expiresAt <= new Date() && item.draftQuote.status !== "CANCELLED" ? "EXPIRED" : item.draftQuote.handoffPackage ? "HANDOFF_READY" : item.draftQuote.status) : item.status) as "NEEDS_CLARIFICATION" | "UNSUPPORTED" | "INVENTORY_REFRESH_REQUIRED" | "UNAVAILABLE" | "READY_FOR_APPROVAL" | "APPROVED" | "REJECTED" | "INTERNAL_DRAFT" | "RELEASE_AUTHORIZED" | "HANDOFF_READY" | "CANCELLED" | "EXPIRED" | `OUTCOME_${string}` }))} />
          <article className="developer-card"><h3>Adapters</h3>{organization.integrationAdapters.length ? organization.integrationAdapters.map((adapter) => <div className="developer-row" key={adapter.id}><span><strong>{adapter.name}</strong><small>{adapter.workflow} · {adapter.environment}{adapter.webhookUrl ? " · webhook configured" : ""}</small></span><em>{adapter.status}</em></div>) : <p className="developer-muted">No adapters configured.</p>}</article>
          <article className="developer-card"><h3>Recent bounded runs</h3>{organization.batchRuns.length ? organization.batchRuns.map((run) => <div className="developer-row" key={run.id}><span><strong>{run.workflow}</strong><small>{run.processedCount}/{run.inputCount} processed · {run.failedCount} failed</small></span><em>{run.status}</em></div>) : <p className="developer-muted">No batch runs recorded.</p>}</article>
          {canApproveRecoveryCase(role) && <article className="developer-card"><h3>Agent diagnostics</h3>{organization.recoveryAgentRuns.length ? organization.recoveryAgentRuns.map((run) => <div className="developer-row" key={run.id}><span><strong>{run.model}</strong><small>{run.totalTokens ?? 0} tokens · {run.providerRequests} provider requests · {run.toolCalls} tools · {run.durationMs ?? 0}ms{run.lastErrorCode ? ` · ${run.lastErrorCode}` : ""}</small>{run.providerRateLimit && <small>{JSON.stringify(run.providerRateLimit)}</small>}</span><em>{run.status}</em></div>) : <p className="developer-muted">No live agent runs recorded.</p>}</article>}
        </div>
      </section>)}
    </main>
  );
}
