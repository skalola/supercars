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
      <section className="developer-heading">
        <p className="developer-kicker">Developer playground</p>
        <h1>{documents ? "Document playground" : apiMode ? "API console" : "Follow one vehicle from record to outcome."}</h1>
        <p>{documents ? "Test a maintenance list, catalog file, or parts inquiry." : apiMode ? "Inspect an API contract, run a scoped request, or load a sandbox example." : "Select a sample vehicle and follow its evidence through six decisions."}</p>
        <PlaygroundTabs active={documents ? "documents" : apiMode ? "api" : "pilot"} partner={partner} />
      </section>
      {documents ? <section id="pilot-demo"><PlaygroundDisclosure sample={sample} /></section> : apiMode ? <IntelligencePlayground key={sample} partner={partner} sample={sample} /> : <GuidedPilot />}
    </main>
  );
}
