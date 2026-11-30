import Link from "next/link";
import { PartnerExperienceGrid } from "@/components/developers/PartnerExperienceGrid";
import { DemandRecoveryDemo } from "@/components/developers/DemandRecoveryDemo";

export default function DeveloperLandingPage() {
  return (
    <main className="developer-main">
      <section className="developer-hero">
        <p className="developer-kicker">AI parts demand recovery</p>
        <h1>Recover parts requests blocked by vehicle uncertainty.</h1>
        <p>Resolve the vehicle, identify missing configuration, check reviewed application evidence, and prepare the next approved step—while abstaining when the facts do not support a recommendation.</p>
        <div className="developer-actions">
          <Link className="developer-primary" href="#demand-recovery-demo">Explore the worked decision</Link>
          <Link href="/developers/playground">Test your API key</Link>
          <Link href="/developers/docs">Explore API Documentation</Link>
          <Link href="/developers/pilots">Model a Pilot</Link>
          <Link href="/developers/console">Open Developer Console</Link>
        </div>
      </section>
      <DemandRecoveryDemo />
      <section className="developer-section"><p className="developer-kicker">Built for your workflow</p><h2>One platform, configurable partner experiences.</h2><PartnerExperienceGrid /></section>
      <section className="developer-section developer-principles">
        <article><strong>Evidence first</strong><span>Facts, inferences, conditions, and unknowns remain distinct.</span></article>
        <article><strong>Commercially measurable</strong><span>Every result can be benchmarked for quality, latency, and unit cost.</span></article>
        <article><strong>Safe by design</strong><span>Tenant isolation, bounded quotas, and conservative fitment are enforced server-side.</span></article>
      </section>
    </main>
  );
}
