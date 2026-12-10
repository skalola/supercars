import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { EnterpriseAgentWorkspace, UnifiedAgentWorkspace } from "@/components/developers/commerce/LifecycleWorkbench";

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
  const sandboxPath = enterprisePilotPath(findAgentPilotPlan("good"));
  const signupHref = signedIn ? sandboxPath : loginHref(sandboxPath, true);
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
            <header className="home-section-heading"><h2 id="adaptive-intelligence-heading">Adaptive Automotive Intelligence</h2></header>
            <EnterpriseSolutions />
          </section>
          <section id="api-integration" className="home-container home-section commerce-section">
            <span id="agent-integration" className="home-anchor" />
            <span id="service-integration" className="home-anchor" />
            <span id="pilot" className="home-anchor" />
            <span id="benchmarks" className="home-anchor" />
            <span id="enterprise-trust" className="home-anchor" />
            <span id="model-card" className="home-anchor" />
            <header className="home-section-heading">
              <h2>Your business. Our intelligence.</h2>
              <p>Bring SupercarDash into your existing websites and business systems.</p>
            </header>
            <EnterpriseAgentWorkspace />
            <div className="agent-architecture" aria-label="Example enterprise integration architecture">
              <ol>
                <li><strong>Client application</strong><span>Website or internal workflow</span></li>
                <li><strong>SupercarDash Agent</strong><span>Scoped credentials and organization isolation</span></li>
                <li><strong>Authorized business data</strong><span>Approved catalog revisions and API operations</span></li>
              </ol>
              <p className="commerce-note">Example connections include catalogs, vehicle and service records, inventory, pricing and service workflows.</p>
            </div>
            <div className="home-actions">
              <a className="home-button home-primary" href={signupHref} data-cta="integration_sandbox">Get API access</a>
              <a className="home-button home-secondary" href="/developers/docs" data-cta="integration_docs">View documentation</a>
            </div>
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
