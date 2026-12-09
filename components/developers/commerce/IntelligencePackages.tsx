import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import { agentPilotPlans, agentTokenRate, sharedIntelligenceFeatures } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { SANDBOX_MAX_REQUESTS_PER_WINDOW } from "@/modules/enterprise/domain/sandbox-policy";

export function IntelligencePaths() {
  return <dl className="enterprise-record intelligence-paths">
    <div><dt>Verified checks</dt><dd>Rules and calculations resolve known inputs, compare applications, and flag missing evidence.</dd></div>
    <div><dt>Assisted reasoning</dt><dd>Where enabled, a language model interprets the request within a bounded run. Additional evidence and verification can take longer.</dd></div>
  </dl>;
}

const sharedLimits = [
  ["Execution paths", "Verified checks and assisted reasoning where enabled"],
  ["Reasoning capacity", "Bounded by workflow and runtime settings"],
  ["Response priority", "No plan-specific priority"],
  ["Included token allowance", "No included allowance listed. Eligible tokens are metered."],
  ["API access", "Test access for provisioned operations. Live access requires approval."],
  ["Sandbox usage limit", `Up to ${SANDBOX_MAX_REQUESTS_PER_WINDOW} requests per hour per provisioned operation`],
  ["Concurrency", "Subject to runtime limits"],
  ["Workspace capacity", "No plan-specific capacity is published"],
  ["Adaptive intelligence", "Verified outcome review. Automated strategy reuse requires qualification."],
] as const;

export function IntelligencePackages() {
  return <>
    <AgentCheckoutSelection>
      <ol className="commerce-tiers intelligence-tiers" aria-label="Professional workspace plans">
        {agentPilotPlans.map((tier) => (
          <li key={tier.id} data-recommended={tier.id === "better" || undefined}>
            {tier.id === "better" && <span className="intelligence-tier-label">Balanced base and usage rate</span>}
            <h3>{tier.name}</h3>
            <p className="intelligence-tier-audience">{tier.description}</p>
            <p className="commerce-plan-price"><strong>${tier.monthlyFeeUsd}</strong> / month</p>
            <p className="commerce-plan-rate">+ {agentTokenRate(tier)} / 1M tokens</p>
            <AgentCheckoutButton plan={tier} className={`home-button ${tier.id === "better" ? "home-primary" : "home-secondary"}`} cta={`pricing_${tier.id}`} subscribe />
            <PlanFeatures items={sharedIntelligenceFeatures} />
            <p className="intelligence-tier-scope">Verified checks and assisted reasoning where enabled. Eligible tokens billed as used.</p>
          </li>
        ))}
      </ol>
    </AgentCheckoutSelection>

    <table className="intelligence-comparison">
      <caption>Compare professional plans</caption>
      <thead><tr><th scope="col">Capability or limit</th>{agentPilotPlans.map(tier => <th scope="col" key={tier.id}>{tier.name}</th>)}</tr></thead>
      <tbody>
        {sharedIntelligenceFeatures.map(feature => <tr key={feature}><th scope="row">{feature}</th>
          {agentPilotPlans.map(tier => <td key={tier.id}><span className="intelligence-check" role="img" aria-label="Included">✓</span></td>)}
        </tr>)}
        <tr><th scope="row">Monthly base</th>{agentPilotPlans.map(tier => <td key={tier.id}>${tier.monthlyFeeUsd}</td>)}</tr>
        <tr><th scope="row">Per 1M tokens</th>{agentPilotPlans.map(tier => <td key={tier.id}>{agentTokenRate(tier)}</td>)}</tr>
        {sharedLimits.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td colSpan={agentPilotPlans.length}>{value}</td></tr>)}
      </tbody>
    </table>
    <p className="commerce-pricing-note">Listed capabilities apply within supported evidence and workspace permissions. Model size alone does not establish fitment or repair accuracy.</p>
  </>;
}
