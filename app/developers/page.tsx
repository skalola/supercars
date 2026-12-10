import { redirect } from "next/navigation";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { UnifiedAgentWorkspace } from "@/components/developers/commerce/LifecycleWorkbench";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const { plan } = await searchParams;
  if (plan !== undefined) redirect(enterprisePilotPath(findAgentPilotPlan(plan)));

  return <main className="developer-home unified-agent-home chat-landing" aria-labelledby="agent-home-title">
    <section id="overview" className="full-agent-hero">
      <h1 id="agent-home-title" className="sr-only">Every car. Every part. Every service.</h1>
      <UnifiedAgentWorkspace />
    </section>
  </main>;
}
