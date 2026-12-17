import { findSetupProfile } from "@/modules/enterprise/domain/workspace-setup";
import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import { agentPilotPlans, agentTokenRate, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

export function IntelligencePaths() {
  return <dl className="enterprise-record intelligence-paths">
    <div><dt>Verified checks</dt><dd>Rules and calculations resolve known inputs, compare applications, and flag missing evidence.</dd></div>
    <div><dt>Assisted reasoning</dt><dd>Where enabled, a language model interprets the request within a bounded run. Additional evidence and verification can take longer.</dd></div>
  </dl>;
}

const audiences = {
  good: "For individual professionals.",
  better: "For shops and parts teams.",
  best: "For higher-volume operations.",
} as const;

export function IntelligencePackages({ partner }: { partner?: string }) {
  const profile = findSetupProfile(partner);
  const goodRate = agentPilotPlans[0].tokenRateCentsPerMillion;
  return <AgentCheckoutSelection>
    <ul className="commerce-tiers intelligence-tiers" aria-label="Intelligence packages">
      <li>
        <h3>Free</h3>
        <p className="intelligence-tier-audience">For everyday automotive needs.</p>
        <p className="commerce-plan-price"><strong>$0</strong> / month</p>
        <p className="commerce-plan-rate">Consumer usage limits</p>
        <a className="home-button home-secondary" href={freeAssistantHref} data-cta="pricing_free_assistant">Get Free</a>
        <PlanFeatures items={["Automotive assistant", "Maintenance and service guidance", "Repair and parts guidance"]} />
      </li>
      {agentPilotPlans.map((tier) => {
        const savings = Math.round((1 - tier.tokenRateCentsPerMillion / goodRate) * 100);
        return <li key={tier.id}>
          <h3>{tier.name}</h3>
          <p className="intelligence-tier-audience">{audiences[tier.id]}</p>
          <p className="commerce-plan-price"><strong>${tier.monthlyFeeUsd}</strong> / month</p>
          <p className="commerce-plan-rate">+ {agentTokenRate(tier)} / 1M tokens</p>
          <AgentCheckoutButton plan={tier} className="home-button home-primary" cta={`pricing_${tier.id}`} label={`Get ${tier.name}`} />
          <a href={`/developers/setup?plan=${tier.id}${profile ? "&partner=" + profile : ""}`}
            data-cta={`sandbox_${tier.id}`}>Try {tier.name} sandbox</a>
          <PlanFeatures items={[
            "Vehicle, maintenance, service, repair and parts intelligence",
            "Catalog uploads and API sandbox",
            "Itemized usage tracking",
            ...(tier.id === "good" ? [] : [`${savings}% lower token rate than Good`]),
          ]} />
        </li>;
      })}
    </ul>
  </AgentCheckoutSelection>;
}
