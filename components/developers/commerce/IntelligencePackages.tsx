import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import { agentPilotPlans, agentTokenRate, sharedIntelligenceFeatures } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

export function IntelligencePaths() {
  return <dl className="enterprise-record intelligence-paths">
    <div><dt>Verified checks</dt><dd>Rules and calculations resolve known inputs, compare applications, and flag missing evidence.</dd></div>
    <div><dt>Assisted reasoning</dt><dd>Where enabled, a language model interprets the request within a bounded run. Additional evidence and verification can take longer.</dd></div>
  </dl>;
}

const planTradeoffs = {
  good: "Lowest monthly fee",
  better: "Lower token rate than Good",
  best: "Lowest token rate",
} satisfies Record<(typeof agentPilotPlans)[number]["id"], string>;

export function IntelligencePackages() {
  return <>
    <AgentCheckoutSelection>
      <ol className="commerce-tiers intelligence-tiers" aria-label="Professional workspace plans">
        {agentPilotPlans.map((tier) => (
          <li key={tier.id} data-recommended={tier.id === "better" || undefined}>
            <p className="intelligence-tier-label">{planTradeoffs[tier.id]}</p>
            <h3>{tier.name}</h3>
            <p className="intelligence-tier-audience">{tier.description}</p>
            <p className="commerce-plan-price"><strong>${tier.monthlyFeeUsd}</strong> / month</p>
            <p className="commerce-plan-rate">+ {agentTokenRate(tier)} / 1M tokens</p>
            <AgentCheckoutButton plan={tier} className={`home-button ${tier.id === "better" ? "home-primary" : "home-secondary"}`} cta={`pricing_${tier.id}`} subscribe />
            <PlanFeatures items={sharedIntelligenceFeatures} />
          </li>
        ))}
      </ol>
    </AgentCheckoutSelection>

    <p className="commerce-pricing-note">All professional plans include verified checks and assisted reasoning where enabled. Capabilities depend on evidence and workspace permissions.</p>
  </>;
}
