import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { PlaygroundTabs } from "@/components/developers/PlaygroundTabs";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ partner?: string; mode?: string; sample?: string }> }) {
  const { partner, mode, sample } = await searchParams;
  const documents = mode === "documents";
  const apiMode = mode === "api" || (Boolean(partner) && mode !== "pilot");
  return (
    <main className="developer-main commerce-workbench">
      <DeveloperPageHeading eyebrow="Developer playground"
        title={documents ? "Document playground" : apiMode ? "API console" : "Follow one vehicle from record to outcome."}
        description={documents ? "Test a maintenance list, catalog file, or parts inquiry." : apiMode ? "Explore a sample request and response, then run it with a scoped API key." : "Select a sample vehicle and follow its evidence through six decisions."}>
        <PlaygroundTabs active={documents ? "documents" : apiMode ? "api" : "pilot"} partner={partner} />
      </DeveloperPageHeading>
      {documents ? <section id="pilot-demo"><PlaygroundDisclosure sample={sample} /></section> : apiMode ? <IntelligencePlayground key={sample} partner={partner} sample={sample} /> : <GuidedPilot />}
    </main>
  );
}
