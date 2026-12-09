import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ partner?: string; mode?: string }> }) {
  const { partner, mode } = await searchParams;
  const apiMode = mode === "api" || (Boolean(partner) && mode !== "pilot");
  const pilotLink = partner ? `?mode=pilot&${new URLSearchParams({ partner })}` : "?mode=pilot";
  const apiLink = partner ? `?mode=api&${new URLSearchParams({ partner })}` : "?mode=api";
  return (
    <main className="developer-main commerce-workbench">
      <section className="developer-heading">
        <p className="developer-kicker">Developer playground</p>
        <h1>{apiMode ? "API console" : "Follow one vehicle from record to outcome."}</h1>
        <p>{apiMode ? "Inspect an API contract, run a scoped request, or load a sandbox example." : "Select a sample vehicle and follow its evidence through six decisions."}</p>
        <nav className="pilot-mode" aria-label="Playground mode">
          <a href={pilotLink} aria-current={!apiMode ? "page" : undefined}>Guided pilot</a>
          <a href={apiLink} aria-current={apiMode ? "page" : undefined}>API console</a>
        </nav>
      </section>
      {apiMode ? <IntelligencePlayground partner={partner} /> : <GuidedPilot />}
    </main>
  );
}
