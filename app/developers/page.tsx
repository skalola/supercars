import { getLocalAgentScenario, LocalAgentRehearsal } from "@/components/agent-experience/LocalAgentRehearsal";
import { redirect } from "next/navigation";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { UnifiedAgentWorkspace } from "@/components/developers/commerce/LifecycleWorkbench";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[]; scenario?: string | string[] }> }) {
  const { plan, scenario } = await searchParams;
  const rehearsal = await getLocalAgentScenario(scenario);
  if (rehearsal) return <main id="pilot-demo"><LocalAgentRehearsal src={rehearsal} /></main>;
  if (plan !== undefined) redirect(enterprisePilotPath(findAgentPilotPlan(plan)));

  return <main className="developer-home unified-agent-home chat-landing" aria-labelledby="agent-home-title">
    <section id="overview" className="full-agent-hero">
      <UnifiedAgentWorkspace />
    </section>
  </main>;
}
