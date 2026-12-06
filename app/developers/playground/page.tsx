import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

export default async function PlaygroundPage({ searchParams }: { searchParams: Promise<{ partner?: string }> }) {
  const { partner } = await searchParams;
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <p className="developer-kicker">Vehicle API sandbox</p>
        <h1>Test vehicle resolution</h1>
        <p>Responses come from the actual authenticated vehicle-resolution API. Unsupported conclusions remain explicit.</p>
      </section>
      <IntelligencePlayground partner={partner} />
    </main>
  );
}
