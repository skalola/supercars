import { loginHref } from "@/lib/auth/return-to";
import Image from "next/image";
import { Suspense } from "react";
import { auth } from "@/auth";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer } from "@/components/developers/commerce/VehicleDiagrams";
import { ServiceHandoff, VehicleHistory } from "@/components/developers/commerce/LifecycleDiagrams";
import { JourneyNavigation, PartsWorkbench, ServiceDashboard } from "@/components/developers/commerce/LifecycleWorkbench";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { EnterpriseTrust } from "@/components/developers/commerce/EnterpriseEvidence";
import { RequestCode } from "@/components/developers/showcase/RequestCode";
import { ENTERPRISE_API_VERSION } from "@/modules/enterprise/presentation/api-response";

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
    <div className="developer-home">
      <main className="commerce-home-layout">
        <section id="overview" className="commerce-hero">
          <div className="home-container enterprise-hero-layout">
            <div className="commerce-lead">
              <p className="home-overline commerce-platform-name">SupercarDash Intelligence</p>
              <h1>Every car. Every part. Every service.</h1>
              <p className="home-lede">From vehicle history to the next completed service.</p>
              <div className="home-actions">
                <a className="home-button home-primary" href="/developers/playground?mode=pilot" data-cta="hero_try_supercardash">Try SupercarDash <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">Explore the API <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <figure className="lifecycle-hero" id="integration" aria-label="Illustrative Ferrari 458 service workflow">
              <div className="lifecycle-hero-photo">
                <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Red Ferrari 458 Italia" fill sizes="(max-width: 1023px) 94vw, 55vw" preload />
              </div>
              <figcaption>
                <a href="#product" data-cta="hero_vehicle"><small>Actual vehicle</small><strong>458 Italia</strong><span>VIN + service · modifications checked</span></a>
                <a href="#verification" data-cta="hero_parts"><small>Parts basket</small><strong>4 pads · 2 rotors</strong><span>Factory brakes · fitment checked</span></a>
                <a href="#ecosystem" data-cta="hero_service"><small>Service shop</small><strong>Front brake job</strong><span>Draft quote · review required</span></a>
                <a href="#brain" data-cta="hero_history"><small>Vehicle history</small><strong>Installation recorded</strong><span>Informs the next service</span></a>
              </figcaption>
              <span className="lifecycle-hero-badge">Illustrative</span>
            </figure>
          </div>
        </section>

        <JourneyNavigation />

        <div className="commerce-story-content commerce-polish">
          <section id="product" className="commerce-section home-band">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>More than a VIN.</h2><p>Know the car as it exists today.</p></header>
              <div id="configuration" className="commerce-primary-visual"><ConfigurationExplorer /></div>
            </div>
          </section>

          <section id="capabilities" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Know what it needs.</h2><p>Turn vehicle history into the next service.</p></header>
            <ServiceDashboard />
          </section>

          <section id="verification" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="adaptive" className="home-anchor" />
              <span id="job-basket" className="home-anchor" />
              <header className="home-section-heading"><h2>Find what actually fits.</h2><p>The right parts for the actual car.</p></header>
              <PartsWorkbench />
            </div>
          </section>

          <section id="ecosystem" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>From cart to service bay.</h2><p>Bring the parts, quote and shop together.</p></header>
            <ServiceHandoff />
          </section>

          <section id="brain" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Every service tells a story.</h2><p>One vehicle record that grows with every service.</p></header>
              <VehicleHistory />
            </div>
          </section>

          <section id="use-cases" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Business solutions</h2></header>
            <EnterpriseSolutions />
          </section>

          <section id="benchmarks" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="enterprise-trust" className="home-anchor" />
              <span id="model-card" className="home-anchor" />
              <header className="home-section-heading"><h2>Built on evidence. Designed for trust.</h2></header>
              <EnterpriseTrust />
            </div>
          </section>
          <section id="api-integration" className="home-container home-section commerce-section">
            <span id="pilot" className="home-anchor" />
            <div className="enterprise-api-feature">
              <div>
                <header className="home-section-heading">
                  <h2>Build with SupercarDash.</h2>
                  <p>Integrate vehicle, maintenance, repair and parts intelligence into your applications.</p>
                </header>
                <div className="home-actions">
                  <a className="home-button home-primary" href={signupHref} data-cta="integration_sandbox">Get API access</a>
                  <a className="home-button home-secondary" href="/developers/docs" data-cta="integration_docs">View documentation</a>
                </div>
              </div>
              <RequestCode message="I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only." response={JSON.stringify({
                requestId: "sample-request",
                apiVersion: ENTERPRISE_API_VERSION,
                data: {
                  component: "front brake pads",
                  productReference: null,
                  questions: ["Which front brake package is installed?"],
                  unresolvedConditions: ["Installed front brake package"],
                },
                usage: { operation: "parts.enquiry.execute", units: 1, remaining: null, resetsAt: null },
              }, null, 2)} />
            </div>
          </section>
          <section id="pricing" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="enterprise-plans" className="home-anchor" />
              <header className="home-section-heading"><h2>Choose your plan</h2><p>Automotive intelligence for everyone. Built to scale.</p></header>
              <IntelligencePackages />
              <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
