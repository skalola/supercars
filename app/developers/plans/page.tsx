import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";
import { agentPilotPlans, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { startEnterpriseWorkspace } from "./start-workspace";

export default async function AgentPlansPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const [session, requestHeaders, query] = await Promise.all([auth(), headers(), searchParams]);
  const selected = findAgentPilotPlan(query.plan);
  const loginOrigin = isDeveloperHostname(requestHeaders.get("host") ?? "") ? SITE_URL : "";
  const returnTo = `/developers/plans${selected ? `?plan=${selected.id}` : ""}#get-started`;
  const loginPath = `${loginOrigin}/login?${new URLSearchParams({ returnTo })}`;

  return (
    <main className="developer-main agent-plans">
      <section className="developer-heading">
        <p className="developer-kicker">SupercarDash for business</p>
        <h1>Choose an agent for your team</h1>
        <p>Compare the proposed enterprise plans, then try the agent in your own pilot workspace. Pilot signup requires no payment.</p>
      </section>
      <div className="agent-plan-grid">
        {agentPilotPlans.map((plan) => (
          <article className="developer-card agent-plan" key={plan.id} data-selected={selected?.id === plan.id}>
            <h2>{plan.name}</h2>
            <p className="agent-plan-price">${plan.priceUsd.toLocaleString("en-US")} <span>USD / month</span></p>
            <p>{plan.description}</p>
            <dl>
              <dt>Proposed model</dt><dd>{plan.model}</dd>
              <dt>Monthly allowance</dt><dd>{plan.monthlyTokens.toLocaleString("en-US")} tokens per workspace</dd>
            </dl>
            <Link className="developer-primary" href={`/developers/plans?plan=${plan.id}#get-started`} aria-current={selected?.id === plan.id ? "true" : undefined}>
              Select {plan.name}
            </Link>
          </article>
        ))}
      </div>
      <p className="developer-muted">
        Proposed paid allowances count model input and output tokens, including verification passes.
        Allowances reset monthly. At the limit, model calls pause until the next period or an upgrade.
      </p>
      <section className="developer-section" id="get-started">
        <h2>{selected ? `Try ${selected.name} in a pilot workspace` : "Start your enterprise pilot"}</h2>
        <p>Your pilot uses the current sample agent and its existing usage limits. Proposed models and paid allowances become available when paid plans launch.</p>
        <div className="developer-actions">
          {session?.user?.id ? (
            <form action={startEnterpriseWorkspace}>
              <input type="hidden" name="plan" value={selected?.id ?? "good"} />
              <button className="developer-primary" type="submit">Open my pilot workspace</button>
            </form>
          ) : (
            <>
              <a className="developer-primary" href={`${loginPath}&mode=register`}>Create an account</a>
              <a href={loginPath}>Sign in</a>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
