import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { PlaygroundTabs } from "@/components/developers/PlaygroundTabs";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";
import { apiConsoleTabs } from "@/lib/developer-console-path";
import Credentials from "./_panels/Credentials";
import Catalog from "./_panels/Catalog";
import Results from "./_panels/Results";
import Integrations from "./_panels/Integrations";
import ApiTools from "./_panels/ApiTools";

type Query = {
  partner?: string; mode?: string; sample?: string; tab?: string;
  catalog?: string; organizationId?: string; dataset?: string; review?: string;
};

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { partner, mode, sample, tab } = await searchParams;
  const documents = mode === "documents";
  const apiMode = mode === "api" || (Boolean(partner) && mode !== "pilot");
  const consoleTab = apiMode && !documents ? apiConsoleTabs.find(item => item.id === tab)?.id : undefined;
  const consolePanels = {
    parts: <Credentials serviceShop={false} />,
    service: <Credentials serviceShop />,
    catalog: <Catalog searchParams={searchParams} />,
    results: <Results searchParams={searchParams} />,
    integrations: <Integrations />,
    tools: <ApiTools />,
  };

  return (
    <main className="developer-main commerce-workbench">
      <DeveloperPageHeading eyebrow="Developer playground"
        title={documents ? "Document playground" : apiMode ? "API console" : "Follow one vehicle from record to outcome."}
        description={documents ? "Test a maintenance list, catalog file, or parts inquiry." : apiMode ? (consoleTab ? "Manage test keys, catalog data, results, and integrations." : "Explore a sample request and response, then run it with a scoped API key.") : "Select a sample vehicle and follow its evidence through six decisions."}>
        <PlaygroundTabs active={documents ? "documents" : apiMode ? "api" : "pilot"} partner={partner} consoleTab={consoleTab} />
      </DeveloperPageHeading>
      {consoleTab ? <div className="developer-console-content">{consolePanels[consoleTab]}</div>
        : documents ? <section id="pilot-demo"><PlaygroundDisclosure sample={sample} /></section> : apiMode ? <IntelligencePlayground key={sample} partner={partner} sample={sample} /> : <GuidedPilot />}
    </main>
  );
}
