import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { partner } = await searchParams;
  return (
    <main className="developer-main commerce-workbench">
      <section className="developer-heading">
        <p className="developer-kicker">Developer playground</p>
        <h1>Build with automotive intelligence.</h1>
        <p>Inspect the API contract, run a scoped request, or try a fixed sandbox example.</p>
      </section>
      <IntelligencePlayground partner={partner} />
    </main>
  );
}
