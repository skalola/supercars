import Link from "next/link";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";
import {
  agentPilotPlans,
  enterprisePilotPath,
  findAgentPilotPlan,
} from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

export async function EnterprisePlans({ plan }: { plan?: string | string[] }) {
  const selected = findAgentPilotPlan(plan);
  const requestHeaders = await headers();
  const developerHost = isDeveloperHostname(requestHeaders.get("host") ?? "");
  const session = selected ? await auth() : null;
  const loginOrigin = developerHost ? SITE_URL : "";
  const loginPath = `${loginOrigin}/login?${new URLSearchParams({ returnTo: enterprisePilotPath(selected) })}`;

  return (
    <section id="enterprise-plans" className="agent-plans" aria-labelledby="enterprise-plans-title">
      <div className="agent-plans-heading">
        <h3 id="enterprise-plans-title">Enterprise plans</h3>
        <p>Proposed annual contracts with a shared monthly token allowance per workspace.</p>
      </div>
      <div className="agent-plan-grid">
        {agentPilotPlans.map((tier) => (
          <article className="developer-card agent-plan" key={tier.id} data-selected={selected?.id === tier.id}>
            <h4>{tier.name}</h4>
            <p className="agent-plan-price">${tier.annualPriceUsd.toLocaleString("en-US")} <span>USD / year</span></p>
            <p>{tier.description}</p>
            <dl>
              <dt>Monthly allowance</dt>
              <dd>{tier.monthlyTokens / 1_000_000}M input + output tokens</dd>
              <dt>Proposed model</dt>
              <dd>{tier.model}</dd>
            </dl>
            <Link
              className="developer-primary"
              href={enterprisePilotPath(tier, developerHost ? "/" : "/developers")}
              aria-current={selected?.id === tier.id ? "true" : undefined}
            >
              Select {tier.name}
            </Link>
          </article>
        ))}
      </div>
      <p className="agent-plans-note">Tokens count across model passes. Allowances reset monthly. Pilot signup is free and uses the sample agent’s limits.</p>
      {selected && (
        <div className="agent-plans-signup" id="enterprise-signup">
          <h3>{selected.name} pilot signup</h3>
          <div className="developer-actions">
            {session?.user?.id ? (
              <form action={startEnterpriseWorkspace}>
                <input type="hidden" name="plan" value={selected.id} />
                <button className="developer-primary" type="submit">Open my pilot workspace</button>
              </form>
            ) : (
              <>
                <a className="developer-primary" href={`${loginPath}&mode=register`}>Create an account</a>
                <a href={loginPath}>Sign in</a>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
