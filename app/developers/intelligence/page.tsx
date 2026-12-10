import type { Metadata } from "next";
import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";

export const metadata: Metadata = { title: { absolute: "Adaptive Automotive Intelligence | SupercarDash Developers" } };

export default function DeveloperIntelligence() {
  return <main className="developer-home unified-agent-home commerce-polish">
    <section id="use-cases" className="home-container home-section commerce-section agent-audiences" aria-labelledby="adaptive-intelligence-heading">
      <span id="adaptive-intelligence" className="home-anchor" />
      {["api-integration", "agent-integration", "pilot", "benchmarks", "enterprise-trust", "model-card"].map(id => (
        <span key={id} id={id} className="home-anchor" />
      ))}
      <header className="home-section-heading"><h1 id="adaptive-intelligence-heading">Adaptive Automotive Intelligence</h1></header>
      <EnterpriseSolutions />
    </section>
  </main>;
}
