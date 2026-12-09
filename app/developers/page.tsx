import { headers } from "next/headers";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";
import { Suspense } from "react";
import { auth } from "@/auth";
import { HomeInteractions } from "@/components/developers/homepage/HomeInteractions";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { UseCases } from "@/components/developers/homepage/UseCases";
import { Benchmarks } from "@/components/developers/homepage/Benchmarks";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { contactEmail, pricing, sandboxLogin } from "./homepage-config";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { HeroVehicle, ConfigurationExplorer, ComponentGraph } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram, VerificationDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { KnowledgeLifecycle, CommerceEcosystem } from "@/components/developers/commerce/LifecycleDiagrams";
import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";

type Search = Promise<{ plan?: string | string[]; sample?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
const footerLinks = [
  ["Product", [["Vehicle configuration", "#product"], ["Benchmarks", "#benchmarks"], ["Playground", "#integration"], ["Workspace", "/developers/console"], ["API docs", "/developers/docs"]]],
  ["Company", [["SupercarDash", "https://supercardash.com"], ["Use cases", "#use-cases"]]],
  ["Security", [["Model card and oversight", "#model-card"], ["Knowledge verification", "#brain"]]],
  ["Legal", [["Privacy policy", "https://supercardash.com/legal/privacy"], ["Terms of use", "https://supercardash.com/legal/terms"]]],
  ["Contact", [["Request a pilot", "#pilot"], ["Email our team", supportLink]]],
] as const;

async function SandboxSignup({ searchParams, loginOrigin }: { searchParams: Search; loginOrigin: string }) {
  const { plan } = await searchParams;
  const selected = findAgentPilotPlan(plan);
  if (!selected) return null;
  const session = await auth();
  return (
    <div id="enterprise-signup" className="home-panel home-signup">
      <h3>Set up your sandbox</h3>
      <p>Get an isolated workspace for sample inquiries and parts inquiry test keys.</p>
      <div className="home-actions">
        {session?.user?.id ? (
          <form action={startEnterpriseWorkspace}>
            <input type="hidden" name="plan" value={selected.id} />
            <button className="home-button home-primary" type="submit" data-cta="sandbox_open_workspace">Open my pilot workspace</button>
          </form>
        ) : (
          <>
            <a className="home-button home-primary" href={sandboxLogin(selected.id, true, loginOrigin)} data-cta="sandbox_register">Create an account</a>
            <a href={sandboxLogin(selected.id, false, loginOrigin)} data-cta="sandbox_sign_in">Sign in</a>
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
  const host = (await headers()).get("host") ?? "";
  const loginOrigin = isDeveloperHostname(host) ? SITE_URL : "";
  const signInHref = sandboxLogin("good", false, loginOrigin);
  const signupHref = sandboxLogin("good", true, loginOrigin);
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
            <a href="#product" data-cta="nav_product">Configuration</a>
            <a href="#capabilities" data-cta="nav_capabilities">Capabilities</a>
            <a href="#integration" data-cta="nav_playground">Playground</a>
            <a href="/developers/docs" data-cta="nav_docs">Docs</a>
            <a href="#pricing" data-cta="nav_pricing">Pricing</a>
          </nav>
          <div className="home-account">
            <a href={signInHref} data-cta="header_sign_in">Sign in</a>
            <a href="#pilot" className="home-button home-primary" data-pilot="" data-cta="header_pilot">Request pilot</a>
          </div>
        </div>
      </header>
      <main id="developer-content">
        <section id="overview" className="home-container commerce-hero">
          <div className="commerce-lead">
            <p className="home-overline"><span className="home-signal" aria-hidden="true" /> Automotive Commerce Intelligence</p>
            <h1>Intelligence for every vehicle. <em>Even the ones that aren’t stock.</em></h1>
            <p className="home-lede">Vehicle configuration, maintenance, repair and parts intelligence through one API.</p>
            <div className="home-actions">
              <a className="home-button home-primary" href="#integration" data-cta="hero_api">Explore the API <span aria-hidden="true">↓</span></a>
              <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">View documentation <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <HeroVehicle />
        </section>

        <section id="product" className="commerce-section home-band">
          <div className="home-container home-section">
            <header className="home-section-heading"><p className="home-overline">Beyond the VIN</p><h2>The VIN is only the beginning.</h2><p>Understand the vehicle as it exists today. Explore configurations based on supplied records.</p></header>
            <ConfigurationExplorer />
          </div>
        </section>

        <section id="configuration" className="home-container home-section commerce-section">
          <header className="home-section-heading"><p className="home-overline">Vehicle configuration intelligence</p><h2>Every component. Every connection.</h2></header>
          <ComponentGraph />
        </section>

        <section id="capabilities" className="home-band commerce-section">
          <div className="home-container home-section">
            <header className="home-section-heading"><h2>One engine. Three capabilities.</h2><p>Illustrative workflows show the inputs that change each decision.</p></header>
            <div className="commerce-capabilities"><MaintenanceDiagram /><RepairDiagram /><FitmentDiagram /></div>
          </div>
        </section>

        <section id="verification" className="home-container home-section commerce-section">
          <span id="adaptive" className="home-anchor" />
          <header className="home-section-heading"><p className="home-overline">Evidence and reasoning</p><h2>Compatibility is verified, not guessed.</h2><p>Known constraints and calculations narrow the candidates. Applicable evidence determines the outcome.</p></header>
          <VerificationDiagram />
          <details className="home-disclosure commerce-extra"><summary data-cta="open_work_order">Compare work order and catalog evidence</summary><FitmentTrace /></details>
          <details id="benchmarks" className="home-disclosure commerce-extra"><summary data-cta="open_benchmarks">Benchmark methodology and results</summary><Benchmarks /></details>
        </section>

        <section id="brain" className="home-band commerce-section">
          <div className="home-container home-section">
            <header className="home-section-heading"><p className="home-overline">Knowledge verification</p><h2>Intelligence that improves with verified knowledge.</h2></header>
            <KnowledgeLifecycle />
            <details id="model-card" className="home-disclosure commerce-extra">
              <summary data-cta="model_card">Model card and oversight</summary>
              <p>Designed for vehicle lookup, maintenance triage and parts decisions using supplied evidence. Coverage depends on the source and configuration. A person reviews unresolved or conflicting findings and approves safety-critical work and final orders.</p>
            </details>
          </div>
        </section>

        <section id="integration" className="home-container home-section commerce-section">
          <header className="home-section-heading"><p className="home-overline">Developer playground</p><h2>Build with automotive intelligence.</h2><p>Run a scoped API request or inspect a fixed sandbox example.</p></header>
          <IntelligencePlayground />
          <div className="commerce-extra" id="playground"><div id="pilot-demo" className="home-playground">
            <h3>Test a document</h3><p>Open a maintenance list, catalog file, or parts inquiry.</p>
            <Suspense fallback={<p role="status">Loading the document sample…</p>}><Playground searchParams={searchParams} /></Suspense>
          </div></div>
        </section>

        <section id="ecosystem" className="home-band commerce-section">
          <div className="home-container home-section">
            <header className="home-section-heading"><p className="home-overline">Automotive commerce</p><h2>From vehicle intelligence to automotive commerce.</h2></header>
            <CommerceEcosystem />
            <details className="home-disclosure commerce-extra" id="use-cases"><summary data-cta="open_use_cases">Explore pilot workflows by team</summary><UseCases /></details>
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
            <Suspense><SandboxSignup searchParams={searchParams} loginOrigin={loginOrigin} /></Suspense>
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
          <div className="home-footer-bottom"><span>© {new Date().getFullYear()} Smartware Labs d/b/a SupercarDash</span><a href={signInHref} data-cta="footer_sign_in">Sign in</a></div>
        </div>
      </footer>
    </HomeInteractions>
  );
}
