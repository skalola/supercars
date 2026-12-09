import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { contactEmail } from "./homepage-config";
import { enterprisePilotPath, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages, IntelligencePaths } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer, ComponentGraph, VehicleDrawing } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram, VerificationDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { KnowledgeLifecycle, CommerceEcosystem } from "@/components/developers/commerce/LifecycleDiagrams";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { commerceSteps } from "@/components/developers/commerce/pilot-workflow";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { EnterpriseEvidence, EnterpriseTrust } from "@/components/developers/commerce/EnterpriseEvidence";
import { RequestCode } from "@/components/developers/showcase/RequestCode";
import { ENTERPRISE_API_VERSION } from "@/modules/enterprise/presentation/api-response";

type Search = Promise<{ plan?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
function CapabilityFlow({ values, kind }: { values: readonly [string, string, string, string]; kind: "maintenance" | "repair" | "parts" }) {
  return <dl className="enterprise-capability enterprise-record" data-capability={kind}>{["Problem", "Input", "Operation", "Output"].map((label, index) =>
    <div key={label}><dt>{label}</dt><dd>{values[index]}</dd></div>)}</dl>;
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
              <h1>Know the vehicle. Verify the part. Complete the job.</h1>
              <p className="home-lede">Configuration-aware intelligence for automotive parts, maintenance and repair commerce.</p>
              <div className="home-actions">
                <a className="home-button home-primary" href="#integration" data-cta="hero_try_supercardash">Try SupercarDash <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">Explore the API <span aria-hidden="true">↗</span></a>
              </div>
              <a className="enterprise-quiet-link" href="#pricing" data-cta="hero_pricing">Compare plans</a>
            </div>
            <figure className="commerce-board enterprise-hero-drawing">
              <div className="commerce-board-label"><span><i /> Vehicle configuration</span><span>ILLUSTRATIVE · R02</span></div>
              <VehicleDrawing selected={1} affected={["Brakes", "Suspension", "Wheels"]} />
              <figcaption>
                <strong>Front axle · aftermarket brake kit</strong>
                <dl className="hero-interfaces"><div><dt>02 · Brakes</dt><dd>Kit-specific pads and rotors</dd></div><div><dt>06 · Wheels</dt><dd>Check kit clearance</dd></div></dl>
                <a href="#product" data-cta="hero_configuration">Compare configurations ↓</a>
              </figcaption>
            </figure>
          </div>
        </section>

        <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
          <ol>{commerceSteps.map(({ id, short }, index) => (
            <li key={id}><a href={`#${id}`} data-cta={`workflow_${id}`}><span aria-hidden="true">0{index + 1}</span>{short}</a></li>
          ))}</ol>
        </nav>

        <div className="commerce-story-content commerce-polish">
          <section id="integration" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading">
                <h2>Intelligence in Action</h2>
                <p>Follow the evidence from installed configuration to a quote your team can review.</p>
              </header>
              <GuidedPilot />
              <div className="home-actions enterprise-entry">
                <a className="home-button home-primary" href={freeAssistantHref} data-cta="workflow_free_assistant">Try the free assistant</a>
                <a className="home-button home-secondary" href={signedIn ? "/developers/assistant" : signupHref} data-cta="workflow_workspace">{signedIn ? "Open workspace" : "Create a sandbox account"}</a>
              </div>
            </div>
          </section>

          <section id={commerceSteps[0].id} className="commerce-section home-band">
            <div className="home-container home-section">
              <header className="home-section-heading commerce-flow-heading"><h2>Beyond the VIN</h2><p>One original VIN. Compare the factory build, a modified chassis, and an engine swap.</p></header>
              <ConfigurationExplorer />
              <details open id="configuration" className="home-disclosure commerce-extra">
                <summary data-cta="open_configuration_graph">Inspect the component graph</summary><ComponentGraph />
              </details>
            </div>
          </section>

          <section id={commerceSteps[1].id} className="home-container home-section commerce-section">
            <header className="home-section-heading commerce-flow-heading"><h2>Maintenance Intelligence</h2><p>Know what the vehicle needs next.</p></header>
            <CapabilityFlow kind="maintenance" values={["Service due is unclear", "Mileage + service history", "Check the applicable interval", "Due work and evidence gaps"]} /><details open className="home-disclosure"><summary>Inspect maintenance and repair logic</summary><div className="commerce-needs">
              <MaintenanceDiagram />
              <div className="commerce-objective">
                <span className="home-overline">Confirmed repair</span>
                <ol className="commerce-mini-flow" aria-label="Confirmed repair objective"><li>Technician finding</li><li>Front axle confirmed</li><li>Repair scope approved</li></ol>
                <strong>Replace front pads and rotors</strong>
              </div>
            </div></details>
          </section>

          <section id={commerceSteps[3].id} className="home-container home-section commerce-section">
            <header className="home-section-heading commerce-flow-heading"><h2>Repair Intelligence</h2><p>Understand the complete job before ordering.</p></header>
            <CapabilityFlow kind="repair" values={["Required lines can be missed", "Confirmed job + fitment", "Expand companion parts and packs", "Complete basket or review list"]} /><details open className="home-disclosure"><summary>Inspect basket and quantity logic</summary><div className="commerce-board commerce-basket-illustration">
              <RepairDiagram />
            </div></details>
          </section>

          <section id={commerceSteps[2].id} className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="adaptive" className="home-anchor" />
              <header className="home-section-heading commerce-flow-heading"><h2>Parts Intelligence</h2><p>Find what fits the installed configuration.</p></header>
              <CapabilityFlow kind="parts" values={["Factory data leaves variants open", "Vehicle configuration + catalog", "Check qualifiers and exclusions", "Verified, conditional, or unresolved"]} /><details open className="home-disclosure"><summary>Inspect clearance and compatibility logic</summary><VerificationDiagram /></details>
              <details open className="home-disclosure commerce-extra"><summary data-cta="open_work_order">Compare work order and catalog evidence</summary><FitmentTrace /></details>
              <details open className="home-disclosure commerce-extra"><summary data-cta="open_fitment_outcomes">Inspect fitment outcomes</summary><FitmentDiagram /></details>
            </div>
          </section>

          <section id={commerceSteps[4].id} className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Commerce handoffs</h2></header>
              <details open className="home-disclosure"><summary>Inspect quote, stock, and booking handoffs</summary><CommerceEcosystem /></details>
            </div>
          </section>

          <section id="use-cases" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Business solutions</h2></header>
            <EnterpriseSolutions />
            <p className="enterprise-scope"><a href="#integration" data-cta="solutions_guided_pilot">Explore the intelligence</a></p>
          </section>
          <section id="benchmarks" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Evidence and performance</h2></header>
            <EnterpriseEvidence />
          </section>
          <section id={commerceSteps[5].id} className="home-container home-section commerce-section">
            <header className="home-section-heading commerce-flow-heading"><h2>Adaptive intelligence</h2><p>Use reviewed outcomes when the next vehicle and evidence match.</p></header>
            <details open className="home-disclosure"><summary>Inspect evidence review and reuse</summary><KnowledgeLifecycle /></details>
            <details open id="model-card" className="home-disclosure commerce-extra">
              <summary data-cta="model_card">Model card and oversight</summary>
              <IntelligencePaths />
              <p>Coverage depends on the source and configuration. A person reviews conflicting evidence and approves safety-critical work and final orders.</p>
            </details>
          </section>

          <section id="enterprise-trust" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Enterprise controls and coverage</h2></header>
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
                <a className="enterprise-quiet-link" href="/developers/playground?mode=documents#pilot-demo" data-cta="pilot_document">Test a document in the playground</a>
              </div>
              <RequestCode message="I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only." response={JSON.stringify({
                requestId: "sample-request",
                apiVersion: ENTERPRISE_API_VERSION,
                data: { replayed: false },
                evidence: [],
                warnings: [],
                unresolvedAttributes: [],
                usage: { operation: "parts.enquiry.execute", units: 1, remaining: null, resetsAt: null },
              }, null, 2)} />
            </div>
          </section>
          <section id="pricing" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="enterprise-plans" className="home-anchor" />
              <header className="home-section-heading"><h2>Choose your plan</h2><p>Automotive intelligence for everyone. Built to scale.</p></header>
              <IntelligencePackages />
              <p className="commerce-pricing-note">Monthly subscriptions and metered usage are billed separately. Production API access is subject to workspace permissions.</p>
              <nav className="commerce-pricing-links" aria-label="Billing and support">
                <a href="/developers/billing" data-cta="pricing_billing">Billing details</a>
                <a href="/developers/billing?view=usage" data-cta="pricing_usage">Usage information</a>
                <a href="/developers/docs" data-cta="pricing_docs">API documentation</a>
                <a href={supportLink} data-cta="pricing_support">{contactEmail}</a>
              </nav>
              <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
