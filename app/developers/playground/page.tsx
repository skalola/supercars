import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { partner } = await searchParams;
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <p className="developer-kicker">Intelligence playground</p>
        <h1>Test the production contract with bounded sandbox data.</h1>
        <p>Responses come from the actual authenticated vehicle-resolution API. Unsupported conclusions remain explicit.</p>
      </section>
      <IntelligencePlayground partner={partner} />
    </main>
  );
}
