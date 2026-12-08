import { redirect } from "next/navigation";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";

export default async function LegacyPlansPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  redirect(enterprisePilotPath(findAgentPilotPlan((await searchParams).plan)));
}
