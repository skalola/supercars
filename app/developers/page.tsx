import { redirect } from "next/navigation";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { UnifiedAgentWorkspace } from "@/components/developers/commerce/LifecycleWorkbench";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const { plan } = await searchParams;
  if (plan !== undefined) redirect(enterprisePilotPath(findAgentPilotPlan(plan)));

  return <main className="developer-home unified-agent-home chat-landing" aria-labelledby="agent-home-title">
    <section id="overview" className="full-agent-hero">
      <UnifiedAgentWorkspace />
    </section>
  </main>;
}
