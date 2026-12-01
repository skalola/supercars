import Link from "next/link";
import { PartnerExperienceGrid } from "@/components/developers/PartnerExperienceGrid";
import { DemandRecoveryDemo } from "@/components/developers/DemandRecoveryDemo";

export default function DeveloperLandingPage() {
  return (
    <main className="developer-main">
      <section className="developer-hero">
        <p className="developer-kicker">AI parts demand recovery</p>
        <h1>Recover parts requests blocked by vehicle uncertainty.</h1>
        <p>Resolve vehicles, check fitment evidence, and flag missing details before quoting.</p>
        <div className="developer-actions developer-landing-actions">
          <Link className="developer-primary" href="#demand-recovery-demo">See demo</Link>
          <Link href="/developers/workflows">Explore developer workflows</Link>
        </div>
      </section>
      <DemandRecoveryDemo />
      <section className="developer-section"><h2>Built for your workflow</h2><PartnerExperienceGrid /></section>
      <section className="developer-section developer-principles">
        <article><strong>Evidence first</strong><span>Facts, inferences, conditions, and unknowns remain distinct.</span></article>
        <article><strong>Commercially measurable</strong><span>Every result can be benchmarked for quality, latency, and unit cost.</span></article>
        <article><strong>Safe by design</strong><span>Tenant isolation, bounded quotas, and conservative fitment are enforced server-side.</span></article>
      </section>
    </main>
  );
}
