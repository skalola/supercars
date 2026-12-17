"use client";

import Link from "next/link";
import { usePilotAudience } from "@/components/developers/showcase/PilotAudience";
import { workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";
import {
  agentPilotPlans, sharedIntelligenceFeatures,
  enterprisePilotPath,
  findAgentPilotPlan,
} from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { WorkspaceSetupForm } from "./setup/WorkspaceSetupForm";

export function EnterprisePlans({ plan, signedIn, loginOrigin }: { plan?: string; signedIn: boolean; loginOrigin: string }) {
  const { partner } = usePilotAudience();
  const selected = findAgentPilotPlan(plan);
  const setup = new URLSearchParams();
  if (selected) setup.set("plan", selected.id);
  if (partner) setup.set("partner", partner);
  const loginPath = `${loginOrigin}/login?${new URLSearchParams({ returnTo: `/developers/setup?${setup}` })}`;

  return (
    <section id="enterprise-plans" className="agent-plans" aria-labelledby="enterprise-plans-title">
      <div className="agent-plans-heading">
        <h3 id="enterprise-plans-title">Enterprise plans</h3>
        <p>Start a free sandbox pilot{partner ? ` for ${workspaceSetupProfiles[partner].label.toLowerCase()}` : ""}. Selecting a plan does not start billing.</p>
      </div>
      <div className="agent-plan-grid">
        {agentPilotPlans.map((tier) => (
          <article className="developer-card agent-plan" key={tier.id} data-selected={selected?.id === tier.id}>
            <h4>{tier.name}</h4>
            <p className="agent-plan-price">${tier.monthlyFeeUsd.toLocaleString("en-US")} <span>USD / month</span></p>
            <p className="agent-plan-rate">
              <span aria-hidden="true">+ </span><strong>${(tier.tokenRateCentsPerMillion / 100).toFixed(2)} per 1M tokens</strong>
            </p>
            <dl className="agent-plan-model">
              <dt>Plan</dt>
              <dd>{tier.description}</dd>
            </dl>
            <ul className="agent-plan-features" aria-label={`${tier.name} plan features`}>
              {sharedIntelligenceFeatures.map((feature) => (
                <li key={feature}><span aria-hidden="true">✓</span>{feature}</li>
              ))}
            </ul>
            <Link
              className="developer-primary"
              href={enterprisePilotPath(tier, loginOrigin ? "/" : "/developers", partner)}
              aria-current={selected?.id === tier.id ? "true" : undefined}
            >
              Select {tier.name}
            </Link>
          </article>
        ))}
      </div>
      <p className="agent-plans-note">Proposed production rates are per workspace. Usage includes input and output tokens across all model passes. Paid access requires a separate agreement.</p>
      {selected && (
        <div className="agent-plans-signup" id="enterprise-signup">
          <h3>{selected.name} pilot signup</h3>
          <div className="developer-actions">
            {signedIn ? (
              <WorkspaceSetupForm key={partner} plan={selected.id} partner={partner} />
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
