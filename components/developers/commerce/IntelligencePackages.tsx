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
  good: "For automotive professionals.",
  better: "For frequent professional use.",
  best: "For high-volume operations.",
} as const;

export function IntelligencePackages() {
  const proRate = agentPilotPlans[0].tokenRateCentsPerMillion;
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
        const savings = Math.round((1 - tier.tokenRateCentsPerMillion / proRate) * 100);
        return <li key={tier.id}>
          <h3>{tier.name}</h3>
          <p className="intelligence-tier-audience">{audiences[tier.id]}</p>
          <p className="commerce-plan-price"><strong>${tier.monthlyFeeUsd}</strong> / month</p>
          <p className="commerce-plan-rate">+ {agentTokenRate(tier)} / 1M tokens</p>
          <AgentCheckoutButton plan={tier} className="home-button home-primary" cta={`pricing_${tier.id}`} label={`Get ${tier.name}`} />
          <PlanFeatures items={tier.id === "good" ? [
            "Professional intelligence workspace",
            "Catalog uploads",
            "API sandbox access",
            "Itemized usage tracking",
          ] : [
            "Same workspace features as Pro",
            `${savings}% lower metered rate than Pro`,
          ]} />
        </li>;
      })}
    </ul>
    <p className="commerce-pricing-note">All professional plans include our supported vehicle, maintenance, repair and parts intelligence.</p>
  </AgentCheckoutSelection>;
}
