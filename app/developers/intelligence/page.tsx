import type { Metadata } from "next";
import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";

export const metadata: Metadata = { title: { absolute: "Adaptive Automotive Intelligence | SupercarDash Developers" } };

export default async function DeveloperIntelligence({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const { mode } = await searchParams;
  return <main className="developer-home unified-agent-home commerce-polish">
    <section id="use-cases" className="developer-main agent-audiences" aria-labelledby="adaptive-intelligence-heading">
      <span id="adaptive-intelligence" className="home-anchor" />
      {["api-integration", "agent-integration", "pilot", "benchmarks", "enterprise-trust", "model-card"].map(id => (
        <span key={id} id={id} className="home-anchor" />
      ))}
      <EnterpriseSolutions mode={mode === "connected" ? "connected" : "embedded"} />
    </section>
  </main>;
}
