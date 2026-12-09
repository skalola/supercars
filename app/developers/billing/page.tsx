import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PartsBillingSummary } from "@/components/enterprise-billing/PartsBillingSummary";
import { AgentCheckoutButton } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import styles from "@/components/enterprise-billing/PartsBilling.module.css";
import { getPartsBillingMembership, getPartsBillingReport } from "@/lib/enterprise/parts-billing";
import { privateMetadata } from "@/lib/seo";
import { currentPartsBillingMonth, partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import { loginHref } from "@/lib/auth/return-to";
import { canPurchaseAgentPlan, formatAgentBillingDate, getAgentBillingAccount, getAgentUsage } from "@/lib/enterprise/agent-billing";
import { agentCheckoutEnabled } from "@/lib/enterprise/agent-billing-stripe";
import { agentBillingPath, agentPilotPlans, agentTokenRate, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { changeAgentPlan, manageAgentBilling } from "./actions";

export const metadata = { ...privateMetadata, title: "Usage & billing | SupercarDash Developers" };

type BillingFilters = { organizationId?: string | string[]; month?: string | string[]; plan?: string | string[]; status?: string | string[] };

async function PartsBillingReport({ userId, filters }: { userId: string; filters: BillingFilters }) {
  const { organizationId } = filters;
  if (typeof organizationId !== "string" || organizationId.length > 120) notFound();
  const membership = await getPartsBillingMembership(userId, organizationId);
  if (!membership) notFound();
  const month = partsBillingMonth(filters.month ?? currentPartsBillingMonth());
  const report = month ? await getPartsBillingReport(membership.organization.id, month) : null;
  const exportQuery = new URLSearchParams({ organizationId, month: month ?? "" });
  return (
    <main className={styles.workspace}>
      <header className={styles.heading}>
        <Link className={styles.link} href="/developers/console">Developer console</Link>
        <h1>Parts Inquiries billing</h1>
        <p>{membership.organization.name} · Shadow billing · No charges collected</p>
      </header>
      <div className={styles.filters}>
        <form className={styles.filters}>
          <input type="hidden" name="organizationId" value={organizationId} />
          <label>Billing month (UTC)<input type="month" name="month" defaultValue={month ?? currentPartsBillingMonth()} required /></label>
          <button className={styles.button}>Show usage</button>
        </form>
        {report && (report.statement || report.unsupportedRates) && (
          <a className={styles.button} href={`/api/account/parts-billing/export?${exportQuery}`}>Download CSV</a>
        )}
      </div>
      {!report && <p role="alert" className={styles.notice}>Choose a valid billing month.</p>}
      {report && <div className={styles.columns}><PartsBillingSummary report={report} /></div>}
    </main>
  );
}

const notices: Record<string, string> = {
  "checkout-return": "If you completed Checkout, your plan will appear once Stripe confirms it. Refresh to check again.",
  "upgrade-scheduled": "Your upgrade is scheduled for the start of your next billing period.",
  unavailable: "We couldn’t complete that billing action. Review your plan or try again in a moment.",
};
const tokens = new Intl.NumberFormat("en-US");

export default async function BillingPage({ searchParams }: { searchParams: Promise<BillingFilters> }) {
  const [session, filters] = await Promise.all([auth(), searchParams]);
  const userId = session?.user?.id;
  const selected = findAgentPilotPlan(filters.plan);
  if (!userId) {
    const returnTo = typeof filters.organizationId === "string" ?
      `${agentBillingPath()}?${new URLSearchParams({ organizationId: filters.organizationId })}` : agentBillingPath(selected);
    return <main className={styles.workspace}>
      <header className={styles.heading}><h1>{selected ? `Choose ${selected.name}` : "Usage & billing"}</h1>
        <p>{selected ? `$${selected.monthlyFeeUsd}/month + ${agentTokenRate(selected)} per million tokens` : "Sign in to view your token usage and manage your plan."}</p>
      </header>
      <div className={styles.filters}>
        <Link className={styles.button} href={loginHref(returnTo)} data-cta="billing_sign_in">Sign in</Link>
        <Link className={styles.link} href={loginHref(returnTo, true)} data-cta="billing_register">Create an account</Link>
      </div>
    </main>;
  }
  if (filters.organizationId !== undefined) return <PartsBillingReport userId={userId} filters={filters} />;

  const account = await getAgentBillingAccount(userId);
  const usage = await getAgentUsage(userId, account, filters.month);
  const { plan, active, pending, subscription, workspace } = account;
  const available = canPurchaseAgentPlan(workspace?.id);
  const notice = typeof filters.status === "string" && Object.hasOwn(notices, filters.status) ? notices[filters.status] : null;
  const maxTokens = Math.max(1, ...usage.runs.map((run) => run.total));
  const upgrade = active && plan && selected && selected.monthlyFeeUsd > plan.monthlyFeeUsd && !subscription?.cancelAtPeriodEnd ? selected : null;
  return <main className={styles.workspace}>
    <header className={styles.heading}>
      <h1>Usage &amp; billing</h1>
      <p className={styles.muted}>Track token usage, review your plan, and manage payment details.</p>
    </header>
    {notice && <p role="status" className={styles.notice}>{notice}</p>}
    <div className={styles.billingOverview}>
      <section className={styles.panel} aria-labelledby="usage-heading">
        <h2 id="usage-heading">Token usage</h2>
        <form className={styles.filters}>
          <label>Usage month (UTC)<input type="month" name="month" max={currentPartsBillingMonth()} defaultValue={usage.month ?? undefined} required /></label>
          <button className={styles.outline}>View month</button>
          {usage.month && <Link className={styles.link} href={agentBillingPath()}>Current period</Link>}
        </form>
        <p className={styles.muted}>{formatAgentBillingDate(usage.start)} to {formatAgentBillingDate(new Date(usage.end.getTime() - 1))} (UTC)</p>
        <dl className={styles.tokenStats}>
          <div><dt>Total tokens</dt><dd>{tokens.format(usage.total)}</dd></div>
          <div><dt>Input</dt><dd>{tokens.format(usage.input)}</dd></div>
          <div><dt>Output</dt><dd>{tokens.format(usage.output)}</dd></div>
          <div><dt>Billable tokens</dt><dd>{tokens.format(usage.billed)}</dd></div>
        </dl>
        {usage.runs.length > 0 ? <div className={styles.usageHistory}>
          <table>
            <caption>Daily token usage (UTC)</caption>
            <thead><tr><th scope="col">Date</th><th scope="col">Total</th></tr></thead>
            <tbody>{usage.runs.map((day) => <tr key={day.day}>
              <th scope="row"><time dateTime={day.day}>{formatAgentBillingDate(new Date(`${day.day}T00:00:00Z`))}</time></th>
              <td><div className={styles.usageBar}><span aria-hidden="true" style={{ width: `${100 * day.total / maxTokens}%` }} />{tokens.format(day.total)}</div></td>
            </tr>)}</tbody>
          </table>
        </div> : <p className={styles.muted}>No tokens recorded for this period.</p>}
        <p className={styles.muted}>Total tokens include successful personal assistant activity. Billable tokens show eligible company-data usage sent to Stripe.</p>
      </section>
      <section className={styles.panel} aria-labelledby="current-plan-heading">
        <h2 id="current-plan-heading">Current plan</h2>
        <p className={styles.currentPlan}>{plan?.name ?? "Free"}</p>
        {plan ? <>
          <p>${plan.monthlyFeeUsd}/month + {agentTokenRate(plan)} per million tokens</p>
          {active && subscription?.currentPeriodEnd && <p className={styles.muted}>{subscription.cancelAtPeriodEnd ? "Ends" : "Renews"} {formatAgentBillingDate(subscription.currentPeriodEnd)}.</p>}
          {!active && <p className={styles.notice}>Billing status: {subscription?.status.toLowerCase().replaceAll("_", " ")}.</p>}
        </> : <p className={styles.muted}>Consumer assistant and API sandbox access.</p>}
        <div className={styles.filters}>
          <a className={styles.button} href="#plans" data-cta="billing_view_plans">View plans</a>
          {subscription?.providerSubscriptionId && <form action={manageAgentBilling}><button className={styles.outline} data-cta="billing_manage">Manage payment &amp; invoices</button></form>}
        </div>
        {workspace && <Link className={styles.link} href={`/developers/assistant?organizationId=${encodeURIComponent(workspace.id)}`} data-cta="billing_open_workspace">Open workspace</Link>}
        {!plan && <a className={styles.link} href={freeAssistantHref} data-cta="billing_free_assistant">Open free assistant</a>}
      </section>
    </div>
    <section id="plans" className={`${styles.panel} ${styles.plansSection}`} aria-labelledby="plans-heading">
      <h2 id="plans-heading">Compare plans</h2>
      <p className={styles.muted}>Each plan has a monthly base fee and a per-token usage rate. Upgrades take effect at your next renewal.</p>
      <div className={styles.billingPlans}>
        {agentPilotPlans.map((tier) => <div key={tier.id} className={styles.billingPlan} data-selected={selected?.id === tier.id ? "true" : undefined}>
          <h3>{tier.name}</h3><p><strong>${tier.monthlyFeeUsd}</strong> / month</p><p>+ {agentTokenRate(tier)} / 1M tokens</p>
          <PlanFeatures items={tier.features} />
          {plan?.id === tier.id ? <span className={styles.muted}>Current plan</span> : null}
          {!pending ? <AgentCheckoutButton plan={{ id: tier.id, name: tier.name }} className={styles.outline} cta={`billing_select_${tier.id}`} /> : null}
          {active && plan && tier.monthlyFeeUsd > plan.monthlyFeeUsd && !subscription?.cancelAtPeriodEnd ?
            <Link className={styles.link} href={agentBillingPath(tier)} data-cta={`billing_select_${tier.id}`}>Upgrade to {tier.name}</Link> : null}
        </div>)}
      </div>
      {upgrade && <div className={styles.checkoutReview}>
        <h3>Upgrade to {upgrade.name}</h3>
        <p>${upgrade.monthlyFeeUsd}/month + {agentTokenRate(upgrade)} per million tokens. Your existing rates apply through the current period.</p>
        {available ? <form action={changeAgentPlan}>
          <input type="hidden" name="plan" value={upgrade.id} />
          <button className={styles.button} data-cta="billing_confirm_upgrade">Schedule upgrade</button>
        </form> : <p className={styles.notice}>{agentCheckoutEnabled() ? "Your workspace needs approval for company-data processing before checkout." : "Online checkout is currently unavailable."} <a className={styles.link} href="/developers#pilot" data-cta="billing_request_pilot">Request a pilot</a></p>}
      </div>}
    </section>
  </main>;
}
