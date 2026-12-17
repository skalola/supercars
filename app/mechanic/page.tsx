import { getLocalAgentScenario, LocalAgentRehearsal } from "@/components/agent-experience/LocalAgentRehearsal";
import { MechanicPageContent } from "@/components/mechanic-assistant/MechanicPageContent";
import { getMechanicVehicleSeed, type MechanicSearchParams } from "@/lib/mechanic-assistant/vehicle-seed";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata = buildPublicMetadata({
  title: "Mechanic Assistant",
  description: "Describe a car symptom, get a next step, and browse parts for your vehicle.",
  path: "/mechanic",
});

export default async function MechanicPage({ searchParams }: { searchParams: Promise<MechanicSearchParams & { scenario?: string | string[] }> }) {
  const params = await searchParams;
  const rehearsal = await getLocalAgentScenario(params.scenario);
  if (rehearsal) return <main><LocalAgentRehearsal src={rehearsal} /></main>;
  return <MechanicPageContent vehicle={await getMechanicVehicleSeed(params)} />;
}
