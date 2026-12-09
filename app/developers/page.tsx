import { loginHref } from "@/lib/auth/return-to";
import Image from "next/image";
import { Suspense } from "react";
import { auth } from "@/auth";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { JourneyNavigation } from "@/components/developers/commerce/LifecycleWorkbench";
import { BookingReplay, EmbeddedAgentReplay, HistoryReplay, MaintenanceReplay, PartsReplay, ProductReplay, VehicleReplay } from "@/components/developers/commerce/ProductReplay";
import { AgentPlayback, AgentProductScene, HeroAgentReplay } from "@/components/developers/commerce/AgentConversation";
import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";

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
        <AgentPlayback>
        <section id="overview" className="commerce-hero">
          <div className="home-container enterprise-hero-layout">
            <div className="commerce-lead">
              <p className="home-overline commerce-platform-name">SupercarDash Intelligence</p>
              <h1>Every car. Every part. Every service.</h1>
              <p className="home-lede">One automotive agent that connects vehicle knowledge, parts and service.</p>
              <div className="home-actions">
                <a className="home-button home-primary" href="/developers/assistant" data-cta="hero_try_supercardash">Try the agent <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">Explore the API <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <figure className="agent-hero" id="integration" aria-label="SupercarDash Agent sample replay">
              <figcaption className="agent-hero-profile">
                <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="Red Ferrari 458 Italia" width={160} height={100} sizes="100px" />
                <div><small>Vehicle passport · sample</small><strong>2014 Ferrari 458 Italia</strong><span>34,900 mi · Service history available</span></div>
              </figcaption>
              <HeroAgentReplay />
            </figure>
          </div>
        </section>

        <JourneyNavigation />

        <div className="commerce-story-content commerce-polish">
          <section id="use-cases" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Business solutions</h2></header>
            <EnterpriseSolutions />
          </section>

          <ProductReplay>
          <section id="product" className="commerce-section home-band">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Know the car beyond the VIN.</h2><p>Know the car as it exists today.</p></header>
              <div id="configuration" className="commerce-primary-visual"><AgentProductScene scene="vehicle"><VehicleReplay /></AgentProductScene></div>
            </div>
          </section>

          <section id="capabilities" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Know what needs attention.</h2><p>Turn vehicle history into the next service.</p></header>
            <AgentProductScene scene="maintenance"><MaintenanceReplay /></AgentProductScene>
          </section>

          <section id="verification" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="adaptive" className="home-anchor" />
              <span id="job-basket" className="home-anchor" />
              <header className="home-section-heading"><h2>Find the right parts. Build the complete cart.</h2><p>The right parts for the actual car.</p></header>
              <AgentProductScene scene="parts"><PartsReplay /></AgentProductScene>
            </div>
          </section>

          <section id="ecosystem" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>From conversation to service bay.</h2><p>Bring the parts, quote and shop together.</p></header>
            <AgentProductScene scene="booking"><BookingReplay /></AgentProductScene>
          </section>

          <section id="brain" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Every service becomes part of the car.</h2><p>One vehicle record that grows with every service.</p></header>
              <AgentProductScene scene="history"><HistoryReplay /></AgentProductScene>
            </div>
          </section>

          </ProductReplay>
          <section id="api-integration" className="home-container home-section commerce-section">
            <span id="pilot" className="home-anchor" />
            <span id="benchmarks" className="home-anchor" />
            <span id="enterprise-trust" className="home-anchor" />
            <span id="model-card" className="home-anchor" />
            <header className="home-section-heading">
              <h2>Your business. Our intelligence.</h2>
              <p>Bring automotive intelligence into your existing websites, applications and business systems.</p>
            </header>
            <EmbeddedAgentReplay />
            <div className="agent-architecture" aria-label="Example enterprise integration architecture">
              <h3>Your data. Your customers. Your systems.</h3>
              <ol>
                <li><strong>Your application</strong><span>Website or internal workflow</span></li>
                <li><strong>SupercarDash Agent</strong><span>Scoped credentials and organization isolation</span></li>
                <li><strong>Authorized systems</strong><span>Approved catalog revisions and API operations</span></li>
              </ol>
              <p className="commerce-note">Example connections through your application include vehicle and service records, inventory and pricing, quotes and bookings. The docs list supported operations and qualification requirements.</p>
            </div>
            <div className="home-actions">
              <a className="home-button home-primary" href={signupHref} data-cta="integration_sandbox">Get API access</a>
              <a className="home-button home-secondary" href="/developers/docs" data-cta="integration_docs">View documentation</a>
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
        </AgentPlayback>
      </main>
    </div>
  );
}
