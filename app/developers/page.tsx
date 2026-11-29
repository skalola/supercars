import Link from "next/link";
import { PartnerExperienceGrid } from "@/components/developers/PartnerExperienceGrid";

export default function DeveloperLandingPage() {
  return (
    <main className="developer-main">
      <section className="developer-hero">
        <p className="developer-kicker">Automotive intelligence infrastructure</p>
        <h1>Evaluate the facts before you integrate the API.</h1>
        <p>Resolve vehicles, test fitment, inspect evidence, and measure appropriate abstention through the same intelligence services that power SupercarDash.</p>
        <div className="developer-actions">
          <Link className="developer-primary" href="/developers/playground">Test Intelligence</Link>
          <Link href="/developers/docs">Explore API Documentation</Link>
          <Link href="/developers/pilots">Model a Pilot</Link>
          <Link href="/developers/console">Open Developer Console</Link>
        </div>
      </section>
      <section className="developer-section"><p className="developer-kicker">Built for your workflow</p><h2>One platform, configurable partner experiences.</h2><PartnerExperienceGrid /></section>
      <section className="developer-section developer-principles">
        <article><strong>Evidence first</strong><span>Facts, inferences, conditions, and unknowns remain distinct.</span></article>
        <article><strong>Commercially measurable</strong><span>Every result can be benchmarked for quality, latency, and unit cost.</span></article>
        <article><strong>Safe by design</strong><span>Tenant isolation, bounded quotas, and conservative fitment are enforced server-side.</span></article>
      </section>
    </main>
  );
}
