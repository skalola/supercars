import { MechanicPageContent } from "@/components/mechanic-assistant/MechanicPageContent";
import { getMechanicVehicleSeed, type MechanicSearchParams } from "@/lib/mechanic-assistant/vehicle-seed";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata = buildPublicMetadata({
  title: "Mechanic Assistant",
  description: "Describe a car symptom, get a next step, and browse parts for your vehicle.",
  path: "/mechanic",
});

export default async function MechanicPage({ searchParams }: { searchParams: Promise<MechanicSearchParams> }) {
  return <MechanicPageContent vehicle={await getMechanicVehicleSeed(await searchParams)} />;
}
