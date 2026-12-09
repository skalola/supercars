import Image from "next/image";
import { loginHref } from "@/lib/auth/return-to";
import { getSessionNavigationContext } from "@/lib/auth/session-context";
import { Suspense } from "react";
import { auth } from "@/auth";
import { HomeInteractions } from "@/components/developers/homepage/HomeInteractions";
import { DeveloperAccountNavigation } from "@/components/developers/DeveloperAccountNavigation";
import { DeveloperAccountLink } from "@/components/developers/homepage/DeveloperAccountLink";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { UseCases } from "@/components/developers/homepage/UseCases";
import { Benchmarks } from "@/components/developers/homepage/Benchmarks";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { contactEmail, pricing } from "./homepage-config";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer, ComponentGraph } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram, VerificationDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { KnowledgeLifecycle, CommerceEcosystem } from "@/components/developers/commerce/LifecycleDiagrams";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { commerceSteps } from "@/components/developers/commerce/pilot-workflow";

type Search = Promise<{ plan?: string | string[]; sample?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
const footerLinks = [
  ["Product", [["Vehicle configuration", "#product"], ["Benchmarks", "#benchmarks"], ["Guided pilot", "#integration"], ["API console", "/developers/playground?mode=api"], ["Workspace", "/developers/console"], ["API docs", "/developers/docs"]]],
  ["Company", [["SupercarDash", "https://supercardash.com"], ["Use cases", "#use-cases"]]],
  ["Security", [["Model card and oversight", "#model-card"], ["Knowledge verification", "#brain"]]],
  ["Legal", [["Privacy policy", "https://supercardash.com/legal/privacy"], ["Terms of use", "https://supercardash.com/legal/terms"]]],
  ["Contact", [["Request a pilot", "#pilot"], ["Email our team", supportLink]]],
] as const;

function FlowHeading({ index }: { index: number }) {
  const { title, subtitle } = commerceSteps[index];
  return <header className="home-section-heading commerce-flow-heading">
    <span className="home-overline" aria-hidden="true">0{index + 1}</span><h2>{title}</h2><p>{subtitle}</p>
  </header>;
}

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

async function Playground({ searchParams }: { searchParams: Search }) {
  const { sample } = await searchParams;
  return <PlaygroundDisclosure sample={typeof sample === "string" ? sample : undefined} />;
}

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Search }) {
  const navigation = getSessionNavigationContext(await auth());
  const { isSignedIn: signedIn } = navigation;
  const sandboxPath = enterprisePilotPath(findAgentPilotPlan("good"));
  const signupHref = signedIn ? sandboxPath : loginHref(sandboxPath, true);
  return (
    <HomeInteractions>
      <a className="home-skip" href="#developer-content">Skip to content</a>
      <header className="home-header">
        <div className="home-container home-header-inner">
          <a href="https://supercardash.com" className="home-wordmark" data-cta="header_main_site" aria-label="SupercarDash Developers, link to main site">
            {/* A small, local logo needs no image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/developer-mark.webp" width="30" height="30" alt="" />
            <span>SupercarDash <small>Developers</small></span>
          </a>
          <nav aria-label="Developer platform" className="home-menu">
            <a href="/developers/assistant" data-cta="nav_sandbox">Sandbox</a>
            <a href="/developers/playground?mode=api" data-cta="nav_api_console">API</a>
            <a href="/developers/docs" data-cta="nav_docs">Docs</a>
            <a href="#pricing" data-cta="nav_pricing">Pricing</a>
          </nav>
          <div className="home-account">
            <a href="#pilot" className="home-button home-primary" data-pilot="" data-cta="header_pilot">Request pilot</a>
            <DeveloperAccountNavigation initialNavigation={navigation} returnPath="/developers" />
          </div>
        </div>
      </header>
      <main id="developer-content">
        <section id="overview" className="commerce-hero">
          <div className="commerce-hero-media" aria-hidden="true">
            <Image src="/images/garage-home-hero.png" alt="" fill sizes="100vw" preload />
          </div>
          <div className="home-container">
            <div className="commerce-lead">
              <h1>Adaptive automotive intelligence.</h1>
              <p className="home-lede">Turn vehicle history into maintenance decisions, verified fitment, and parts sales.</p>
              <div className="home-actions">
                <a className="home-button home-primary" href="#integration" data-cta="hero_guided_pilot">Try the guided pilot <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">View documentation <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </div>
        </section>

        <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
          <ol>{commerceSteps.map(({ id, short, title }, index) => (
            <li key={id}><a href={`#${id}`} aria-label={`${short}: ${title}`} data-cta={`workflow_${id}`}><span>0{index + 1}</span>{short}</a></li>
          ))}</ol>
        </nav>

        <section id={commerceSteps[0].id} className="commerce-section home-band">
          <div className="home-container home-section">
            <FlowHeading index={0} />
            <ConfigurationExplorer />
            <details id="configuration" className="home-disclosure commerce-extra">
              <summary data-cta="open_configuration_graph">Inspect the component graph</summary><ComponentGraph />
            </details>
          </div>
        </section>

        <section id={commerceSteps[1].id} className="home-container home-section commerce-section">
          <FlowHeading index={1} />
          <div className="commerce-needs">
            <MaintenanceDiagram />
            <div className="commerce-objective">
              <span className="home-overline">Confirmed repair</span>
              <ol className="commerce-mini-flow" aria-label="Confirmed repair objective"><li>Technician finding</li><li>Front axle confirmed</li><li>Repair scope approved</li></ol>
              <strong>Replace front pads and rotors</strong>
            </div>
          </div>
        </section>

        <section id={commerceSteps[2].id} className="home-band commerce-section">
          <div className="home-container home-section">
            <span id="adaptive" className="home-anchor" />
            <FlowHeading index={2} />
            <VerificationDiagram />
            <details className="home-disclosure commerce-extra"><summary data-cta="open_work_order">Compare work order and catalog evidence</summary><FitmentTrace /></details>
            <details className="home-disclosure commerce-extra"><summary data-cta="open_fitment_outcomes">Inspect fitment outcomes</summary><FitmentDiagram /></details>
            <details id="benchmarks" className="home-disclosure commerce-extra"><summary data-cta="open_benchmarks">Benchmark methodology and results</summary><Benchmarks /></details>
          </div>
        </section>

        <section id={commerceSteps[3].id} className="home-container home-section commerce-section">
          <FlowHeading index={3} />
          <div className="commerce-board commerce-basket-illustration">
            <RepairDiagram />
          </div>
        </section>

        <section id={commerceSteps[4].id} className="home-band commerce-section">
          <div className="home-container home-section">
            <FlowHeading index={4} />
            <CommerceEcosystem />
            <details className="home-disclosure commerce-extra" id="use-cases"><summary data-cta="open_use_cases">Explore pilot workflows by team</summary><UseCases /></details>
          </div>
        </section>

        <section id={commerceSteps[5].id} className="home-container home-section commerce-section">
          <FlowHeading index={5} />
          <KnowledgeLifecycle />
          <details id="model-card" className="home-disclosure commerce-extra">
            <summary data-cta="model_card">Model card and oversight</summary>
            <p>Designed for vehicle lookup, maintenance triage and parts decisions using supplied evidence. Coverage depends on the source and configuration. A person reviews unresolved or conflicting findings and approves safety-critical work and final orders.</p>
          </details>
        </section>

        <section id="integration" className="home-band commerce-section">
          <div className="home-container home-section">
            <header className="home-section-heading">
              <p className="home-overline">Guided pilot</p><h2>Follow one vehicle from record to outcome.</h2>
              <p>Choose a vehicle and see how the agent carries each decision forward.</p>
            </header>
            <GuidedPilot />
            <div className="home-actions commerce-extra">
              <a className="home-button home-secondary" href="/developers/playground?mode=api" data-cta="pilot_api_console">Open the API console</a>
              <a href="#pilot-demo" data-cta="pilot_document">Try a document sample</a>
            </div>
            <div className="commerce-extra" id="playground"><div id="pilot-demo" className="home-playground">
              <h3>Test a document</h3><p>Open a maintenance list, catalog file, or parts inquiry.</p>
              <Suspense fallback={<p role="status">Loading the document sample…</p>}><Playground searchParams={searchParams} /></Suspense>
            </div></div>
          </div>
        </section>

        <section id="pilot" className="home-container commerce-pilot">
          <div><p className="home-overline">Enterprise pilot</p><h2>Validate a workflow on your own cases.</h2><p>Bring representative VINs and records. Agree on the evidence, review time, and success criteria.</p></div>
          <a className="home-button home-secondary" href={supportLink} data-pilot="" data-cta="pilot_section_request">Request a pilot <span aria-hidden="true">↗</span></a>
        </section>

        <section id="pricing" className="home-band commerce-section">
          <div className="home-container home-section">
            <span id="enterprise-plans" className="home-anchor" />
            <header className="home-section-heading"><p className="home-overline">API access and pricing</p><h2>Choose the intelligence your business needs.</h2><p>Sandbox requests are bounded. Paid access, usage and pricing are scoped during qualification.</p></header>
            <ol className="commerce-tiers" aria-label="Commercial intelligence tiers">
              {pricing.map((tier) => (
                <li key={tier.id}>
                  <span className="home-overline">{tier.id === "sandbox" ? "Test access" : "Planned commercial tier"}</span>
                  <h3>{tier.name}</h3><p>{tier.audience}</p>
                  <ul>{tier.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
                  {tier.id === "sandbox"
                    ? <a className="home-button home-primary" href={signupHref} data-cta="pricing_sandbox">{tier.availability}</a>
                    : <a className="home-button home-secondary" href="#pilot" data-pilot="api" data-cta={`pricing_${tier.id}`}>{tier.availability}</a>}
                </li>
              ))}
            </ol>
            <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
          </div>
        </section>
      </main>
      <footer className="home-footer">
        <div className="home-container">
          <nav aria-label="Developer footer" className="home-footer-grid">
            {footerLinks.map(([group, links]) => (
              <div key={group}>
                <h2>{group}</h2>
                {links.map(([label, href]) => <a key={label} href={href} data-pilot={href === "#pilot" ? "" : undefined} data-cta={`footer_${label.toLowerCase().replaceAll(" ", "_")}`}>{label}</a>)}
              </div>
            ))}
          </nav>
          <div className="home-footer-bottom"><span>© {new Date().getFullYear()} Smartware Labs d/b/a SupercarDash</span><DeveloperAccountLink signedIn={signedIn} /></div>
        </div>
      </footer>
    </HomeInteractions>
  );
}
