import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { UnifiedAgentWorkspace } from "@/components/developers/commerce/LifecycleWorkbench";

type Search = Promise<{ plan?: string | string[] }>;
async function SandboxSignup({ searchParams, signedIn }: { searchParams: Search; signedIn: boolean }) {
  const { plan } = await searchParams;
  const selected = findAgentPilotPlan(plan);
  if (!selected) return null;
  const returnTo = enterprisePilotPath(selected);
  return (
    <div id="enterprise-signup" className="home-panel home-signup">
      <h3>Set up your sandbox</h3>
      <p>Get an isolated workspace for sample inquiries and parts inquiry test keys.</p>
      <div className="home-actions">
        {signedIn ? (
          <form action={startEnterpriseWorkspace}>
            <input type="hidden" name="plan" value={selected.id} />
            <button className="home-button home-primary" type="submit" data-cta="sandbox_open_workspace">Open my pilot workspace</button>
          </form>
        ) : (
          <>
            <a className="home-button home-primary" href={loginHref(returnTo, true)} data-cta="sandbox_register">Create an account</a>
            <a href={loginHref(returnTo)} data-cta="sandbox_sign_in">Sign in</a>
          </>
        )}
      </div>
    </div>
  );
}

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Search }) {
  const signedIn = Boolean((await auth())?.user?.id);
  return (
    <div className="developer-home unified-agent-home">
      <main className="commerce-home-layout">
        <section id="overview" className="commerce-hero full-agent-hero">
          <header className="home-container commerce-lead">
            <h1>Every car. Every part. Every service.</h1>
            <p className="home-lede">Automotive intelligence through one conversation.</p>
          </header>
          <UnifiedAgentWorkspace />
        </section>

        <div className="commerce-story-content commerce-polish">
          <section id="use-cases" className="home-container home-section commerce-section agent-audiences" aria-labelledby="adaptive-intelligence-heading">
            <span id="adaptive-intelligence" className="home-anchor" />
            {["api-integration", "agent-integration", "pilot", "benchmarks", "enterprise-trust", "model-card"].map(id => (
              <span key={id} id={id} className="home-anchor" />
            ))}
            <header className="home-section-heading"><h2 id="adaptive-intelligence-heading">Adaptive Automotive Intelligence</h2></header>
            <EnterpriseSolutions />
          </section>
          <section id="pricing" className="home-band commerce-section" aria-label="Subscription packages">
            <div className="home-container home-section">
              <span id="enterprise-plans" className="home-anchor" />
              <IntelligencePackages />
              <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
