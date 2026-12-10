import { apiConsoleHref } from "@/lib/developer-console-path";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PartsBillingSummary } from "@/components/enterprise-billing/PartsBillingSummary";
import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import reportStyles from "@/components/enterprise-billing/PartsBilling.module.css";
import { BillingUsage } from "./BillingUsage";
import styles from "./BillingDashboard.module.css";
import { getPartsBillingMembership, getPartsBillingReport } from "@/lib/enterprise/parts-billing";
import { privateMetadata } from "@/lib/seo";
import { currentPartsBillingMonth, partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import { loginHref } from "@/lib/auth/return-to";
import { canPurchaseAgentPlan, formatAgentBillingDate, getAgentBillingAccount, getAgentUsage } from "@/lib/enterprise/agent-billing";
import { agentCheckoutEnabled } from "@/lib/enterprise/agent-billing-stripe";
import { agentBillingPath, agentPilotPlans, agentTokenRate, sharedIntelligenceFeatures, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { changeAgentPlan, manageAgentBilling } from "./actions";

export const metadata = { ...privateMetadata, title: "Usage & billing | SupercarDash Developers" };

type BillingFilters = { organizationId?: string | string[]; month?: string | string[]; view?: string | string[]; plan?: string | string[]; status?: string | string[] };

async function PartsBillingReport({ userId, filters }: { userId: string; filters: BillingFilters }) {
  const { organizationId } = filters;
  if (typeof organizationId !== "string" || organizationId.length > 120) notFound();
  const membership = await getPartsBillingMembership(userId, organizationId);
  if (!membership) notFound();
  const month = partsBillingMonth(filters.month ?? currentPartsBillingMonth());
  const report = month ? await getPartsBillingReport(membership.organization.id, month) : null;
  const exportQuery = new URLSearchParams({ organizationId, month: month ?? "" });
  return (
    <main className={reportStyles.workspace}>
      <DeveloperPageHeading eyebrow="Developer billing" title="Parts Inquiries billing"
        description={`${membership.organization.name} · Shadow billing · No charges collected`}>
        <Link className={reportStyles.link} href={apiConsoleHref("parts")}>API keys</Link>
      </DeveloperPageHeading>
      <div className={reportStyles.filters}>
        <form className={reportStyles.filters}>
          <input type="hidden" name="organizationId" value={organizationId} />
          <label>Billing month (UTC)<input type="month" name="month" defaultValue={month ?? currentPartsBillingMonth()} required /></label>
          <button className={reportStyles.button}>Show usage</button>
        </form>
        {report && (report.statement || report.unsupportedRates) && (
          <a className={reportStyles.button} href={`/api/account/parts-billing/export?${exportQuery}`}>Download CSV</a>
        )}
      </div>
      {!report && <p role="alert" className={reportStyles.notice}>Choose a valid billing month.</p>}
      {report && <div className={reportStyles.columns}><PartsBillingSummary report={report} /></div>}
    </main>
  );
}

const notices: Record<string, string> = {
  "checkout-return": "Your subscription will appear once payment is confirmed.",
  "upgrade-scheduled": "Your upgrade is scheduled for the start of your next billing period.",
  unavailable: "We couldn’t complete that billing action. Try again in a moment.",
};
const views = [
  { id: "usage", name: "Usage" },
  { id: "plans", name: "Plan" },
  { id: "billing", name: "Payments & invoices" },
] as const;

type BillingView = (typeof views)[number]["id"];

function viewHref(view: BillingView, month?: string | null) {
  const query = new URLSearchParams();
  if (view !== "usage") query.set("view", view);
  if (month) query.set("month", month);
  return agentBillingPath() + (query.size ? "?" + query : "");
}

export default async function BillingPage({ searchParams }: { searchParams: Promise<BillingFilters> }) {
  const [session, filters] = await Promise.all([auth(), searchParams]);
  const userId = session?.user?.id;
  const selected = findAgentPilotPlan(filters.plan);
  const month = typeof filters.month === "string" ? partsBillingMonth(filters.month) : null;
  const view = views.find(({ id }) => id === filters.view)?.id ??
    (selected || filters.status === "upgrade-scheduled" ? "plans" : filters.status === "checkout-return" ? "billing" : "usage");

  if (!userId) {
    const returnTo = typeof filters.organizationId === "string"
      ? `${agentBillingPath()}?${new URLSearchParams({ organizationId: filters.organizationId, ...(month ? { month } : {}) })}`
      : selected ? agentBillingPath(selected) : viewHref(view, month);
    return <main className={styles.dashboard}>
      <div className={styles.content}>
<DeveloperPageHeading eyebrow="Developer console" title="Usage &amp; billing" description="Sign in to view your token usage and manage your plan." />
        <div className={styles.actions}>
          <Link className={styles.primary} href={loginHref(returnTo)} data-cta="billing_sign_in">Sign in</Link>
          <Link className={styles.outline} href={loginHref(returnTo, true)} data-cta="billing_register">Create an account</Link>
        </div>
      </div>
    </main>;
  }
  if (filters.organizationId !== undefined) return <PartsBillingReport userId={userId} filters={filters} />;

  const account = await getAgentBillingAccount(userId);
  const { plan, active, pending, subscription, workspace } = account;
  const notice = typeof filters.status === "string" && Object.hasOwn(notices, filters.status) ? notices[filters.status] : null;
  const upgrade = active && plan && selected && selected.monthlyFeeUsd > plan.monthlyFeeUsd && !subscription?.cancelAtPeriodEnd ? selected : null;
  const usage = view === "usage" ? await getAgentUsage(userId, account, filters.month) : null;

  return <main className={styles.dashboard}>
    <div className={styles.content}>
      <DeveloperPageHeading eyebrow="Developer console" title="Usage &amp; billing" description="Review token usage, manage your plan, and view invoices." />
      <nav className={styles.navigation} aria-label="Billing sections">
        {views.map(({ id, name }) => <Link
          key={id}
          href={viewHref(id, month)}
          aria-current={id === view ? "page" : undefined}
          data-cta={`billing_tab_${id}`}
        >{name}</Link>)}
      </nav>
      {notice && <p role="status" className={styles.notice}>{notice}</p>}

      {usage && <BillingUsage usage={usage} />}

      {view === "plans" && <div className={styles.view}>
        <section className={styles.accountRow} aria-labelledby="current-plan-heading">
          <div>
            <h2 id="current-plan-heading">Current plan</h2>
            <p className={styles.currentPlan}>{plan?.name ?? "Free"}</p>
            {plan ? <>
              <p className={styles.muted}>${plan.monthlyFeeUsd}/month + {agentTokenRate(plan)} per million tokens</p>
              {active && subscription?.currentPeriodEnd && <p className={styles.muted}>
                {subscription.cancelAtPeriodEnd ? "Ends" : "Renews"} {formatAgentBillingDate(subscription.currentPeriodEnd)}.
              </p>}
              {!active && <p className={styles.muted}>Billing status: {subscription?.status.toLowerCase().replaceAll("_", " ")}.</p>}
            </> : <p className={styles.muted}>Consumer assistant and API sandbox access.</p>}
          </div>
          <div className={styles.actions}>
            {workspace && <Link className={styles.outline} href={apiConsoleHref("parts")} data-cta="billing_open_console">Open API keys</Link>}
            {!plan && <a className={styles.textLink} href={freeAssistantHref} data-cta="billing_free_assistant">Open free assistant</a>}
          </div>
        </section>
        <section id="plans" className={styles.planSection} aria-labelledby="plans-heading">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="plans-heading">Compare plans</h2>
              <p className={styles.muted}>Monthly base fee plus token usage. Upgrades take effect at renewal.</p>
            </div>
          </div>
          <PlanFeatures items={sharedIntelligenceFeatures} />
          <AgentCheckoutSelection>
            <div className={styles.plans}>
              {agentPilotPlans.map((tier) => <article key={tier.id} className={styles.planCard} data-selected={selected?.id === tier.id || undefined}>
                <h3>{tier.name}</h3>
                <p className={styles.price}><strong>${tier.monthlyFeeUsd}</strong><span> / month</span></p>
                <p className={styles.muted}>+ {agentTokenRate(tier)} / 1M tokens</p>
                {plan?.id === tier.id && <span className={styles.muted}>Current plan</span>}
                {!pending && <AgentCheckoutButton plan={{ id: tier.id, name: tier.name }} className={styles.outline} cta={`billing_select_${tier.id}`} />}
                {active && plan && tier.monthlyFeeUsd > plan.monthlyFeeUsd && !subscription?.cancelAtPeriodEnd &&
                  <Link className={styles.outline} href={agentBillingPath(tier)} data-cta={`billing_select_${tier.id}`}>Upgrade to {tier.name}</Link>}
              </article>)}
            </div>
          </AgentCheckoutSelection>
          {upgrade && <div className={styles.upgrade}>
            <h3>Upgrade to {upgrade.name}</h3>
            <p>${upgrade.monthlyFeeUsd}/month + {agentTokenRate(upgrade)} per million tokens. Your existing rates apply through the current period.</p>
            {canPurchaseAgentPlan(workspace?.id) ? <form action={changeAgentPlan}>
              <input type="hidden" name="plan" value={upgrade.id} />
              <button className={styles.primary} data-cta="billing_confirm_upgrade">Schedule upgrade</button>
            </form> : <p role="status" className={styles.muted}>
              {agentCheckoutEnabled() ? "Your workspace needs approval for company-data processing before checkout." : "Online checkout is currently unavailable."}{" "}
              <a className={styles.textLink} href="/developers?plan=good#enterprise-signup" data-cta="billing_sandbox">Open the API sandbox</a>
            </p>}
          </div>}
        </section>
      </div>}

      {view === "billing" && <section className={styles.view} aria-labelledby="payment-heading">
        <div className={styles.sectionHeading}><h2 id="payment-heading">Payments &amp; invoices</h2></div>
        <div className={styles.paymentPanel}>
          <div className={styles.accountRow}>
            <div>
              <h3>Payment methods and billing details</h3>
              <p className={styles.muted}>{subscription?.providerSubscriptionId
                ? "Update your payment method and download invoices in the billing portal."
                : "Payment methods and invoices will appear after you start a paid subscription."}</p>
            </div>
            {subscription?.providerSubscriptionId
              ? <form action={manageAgentBilling}><button className={styles.primary} data-cta="billing_manage">Open billing portal</button></form>
              : <Link className={styles.outline} href={viewHref("plans", month)} data-cta="billing_view_plans">View plans</Link>}
          </div>
        </div>
      </section>}
    </div>
  </main>;
}
