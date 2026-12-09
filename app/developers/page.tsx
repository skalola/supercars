import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { contactEmail } from "./homepage-config";
import { agentPilotPlans, agentTokenRate, enterprisePilotPath, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer, ComponentGraph, VehicleDrawing } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram, VerificationDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { KnowledgeLifecycle, CommerceEcosystem } from "@/components/developers/commerce/LifecycleDiagrams";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { commerceSteps } from "@/components/developers/commerce/pilot-workflow";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { EnterpriseEvidence, EnterpriseTrust } from "@/components/developers/commerce/EnterpriseEvidence";
import { RequestCode } from "@/components/developers/showcase/RequestCode";
import { SANDBOX_MAX_REQUESTS_PER_WINDOW } from "@/modules/enterprise/domain/sandbox-policy";

type Search = Promise<{ plan?: string | string[]; sample?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
function FlowHeading({ index }: { index: number }) {
  const { title, subtitle } = commerceSteps[index];
  return <header className="home-section-heading commerce-flow-heading">
    <span className="home-overline" aria-hidden="true">0{index + 1}</span><h2>{title}</h2><p>{subtitle}</p>
  </header>;
}

function CapabilityFlow({ values }: { values: readonly [string, string, string, string] }) {
  return <dl className="enterprise-capability enterprise-record">{["Problem", "Input", "Operation", "Output"].map((label, index) =>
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

async function Playground({ searchParams }: { searchParams: Search }) {
  const { sample } = await searchParams;
  return <PlaygroundDisclosure sample={typeof sample === "string" ? sample : undefined} />;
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
                <a className="home-button home-primary" href="#pilot" data-cta="hero_enterprise_pilot">Request enterprise pilot <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">Explore the API <span aria-hidden="true">↗</span></a>
              </div>
            </div>
            <figure className="commerce-board enterprise-hero-drawing">
              <div className="commerce-board-label"><span><i /> Vehicle configuration</span><span>ILLUSTRATIVE · R02</span></div>
              <VehicleDrawing selected={1} affected={["Brakes", "Suspension", "Wheels"]} />
              <figcaption><span>Installed assembly</span><strong>Front axle · aftermarket brake kit</strong><a href="#product" data-cta="hero_configuration">Inspect configuration ↓</a></figcaption>
            </figure>
          </div>
        </section>

        <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
          <ol>{commerceSteps.map(({ id, short }, index) => (
            <li key={id}><a href={`#${id}`} data-cta={`workflow_${id}`}><span aria-hidden="true">0{index + 1}</span>{short}</a></li>
          ))}</ol>
        </nav>

        <div className="commerce-story-content commerce-polish">
          <section id="use-cases" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Business solutions</h2></header>
            <EnterpriseSolutions />
            <p className="enterprise-scope"><a href="#integration" data-cta="solutions_guided_pilot">Try the guided pilot</a></p>
          </section>
          <section id="integration" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading">
                <h2>Guided workspace</h2>
                <p>Follow the evidence from installed configuration to a quote your team can review.</p>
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

          <section id={commerceSteps[0].id} className="commerce-section home-band">
            <div className="home-container home-section">
              <header className="home-section-heading commerce-flow-heading"><h2>Same VIN. Different parts.</h2><p>Compare a factory build with a modified chassis or an engine swap.</p></header>
              <ConfigurationExplorer />
              <details id="configuration" className="home-disclosure commerce-extra">
                <summary data-cta="open_configuration_graph">Inspect the component graph</summary><ComponentGraph />
              </details>
            </div>
          </section>

          <section id="benchmarks" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Evidence and performance</h2></header>
            <EnterpriseEvidence />
          </section>
          <section id={commerceSteps[1].id} className="home-container home-section commerce-section">
            <FlowHeading index={1} />
            <CapabilityFlow values={["Service due is unclear", "Mileage + service history", "Check the applicable interval", "Due work and evidence gaps"]} /><details className="home-disclosure"><summary>Inspect maintenance and repair logic</summary><div className="commerce-needs">
              <MaintenanceDiagram />
              <div className="commerce-objective">
                <span className="home-overline">Confirmed repair</span>
                <ol className="commerce-mini-flow" aria-label="Confirmed repair objective"><li>Technician finding</li><li>Front axle confirmed</li><li>Repair scope approved</li></ol>
                <strong>Replace front pads and rotors</strong>
              </div>
            </div></details>
          </section>

          <section id={commerceSteps[2].id} className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="adaptive" className="home-anchor" />
              <FlowHeading index={2} />
              <CapabilityFlow values={["Factory data leaves variants open", "Vehicle configuration + catalog", "Check qualifiers and exclusions", "Verified, conditional, or unresolved"]} /><details className="home-disclosure"><summary>Inspect clearance and compatibility logic</summary><VerificationDiagram /></details>
              <details className="home-disclosure commerce-extra"><summary data-cta="open_work_order">Compare work order and catalog evidence</summary><FitmentTrace /></details>
              <details className="home-disclosure commerce-extra"><summary data-cta="open_fitment_outcomes">Inspect fitment outcomes</summary><FitmentDiagram /></details>
            </div>
          </section>

          <section id={commerceSteps[3].id} className="home-container home-section commerce-section">
            <FlowHeading index={3} />
            <CapabilityFlow values={["Required lines can be missed", "Confirmed job + fitment", "Expand companion parts and packs", "Complete basket or review list"]} /><details className="home-disclosure"><summary>Inspect basket and quantity logic</summary><div className="commerce-board commerce-basket-illustration">
              <RepairDiagram />
            </div></details>
          </section>

          <section id={commerceSteps[4].id} className="home-band commerce-section">
            <div className="home-container home-section">
              <FlowHeading index={4} />
              <details className="home-disclosure"><summary>Inspect quote, stock, and booking handoffs</summary><CommerceEcosystem /></details>
            </div>
          </section>

          <section id={commerceSteps[5].id} className="home-container home-section commerce-section">
            <FlowHeading index={5} />
            <details className="home-disclosure"><summary>Inspect evidence review and reuse</summary><KnowledgeLifecycle /></details>
            <details id="model-card" className="home-disclosure commerce-extra">
              <summary data-cta="model_card">Model card and oversight</summary>
              <p>Designed for vehicle lookup, maintenance triage and parts decisions using supplied evidence. Coverage depends on the source and configuration. A person reviews unresolved or conflicting findings and approves safety-critical work and final orders.</p>
            </details>
          </section>

          <section id="enterprise-trust" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Enterprise controls and coverage</h2></header>
              <EnterpriseTrust />
            </div>
          </section>
          <section id="api-integration" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Integrate in the sandbox</h2><p>Run a parts enquiry with a scoped test key and an authorized sample revision. Production access depends on the operation and pilot approval.</p></header>
            <RequestCode message="I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only." />
            <div className="home-actions">
              <a className="home-button home-secondary" href="/developers/docs" data-cta="integration_docs">Read the API docs</a>
              <a className="home-button home-secondary" href={signupHref} data-cta="integration_sandbox">Set up a sandbox</a>
              <a href="#pilot" data-cta="integration_pilot">Discuss an enterprise pilot</a>
            </div>
          </section>
          <section id="pilot" className="home-container commerce-pilot">
            <div><p className="home-overline">Enterprise pilot</p><h2>Evaluate a workflow on your own cases.</h2></div>
            <dl className="enterprise-record pilot-scope">
              <div><dt>What you bring</dt><dd>Representative VINs, approved catalog or service records, and a reviewer who knows the workflow.</dd></div>
              <div><dt>How we evaluate</dt><dd>Agree on scope and expected outcomes. Compare the same held-out cases, including missing and conflicting evidence.</dd></div>
              <div><dt>What you get</dt><dd>A case-level results review, an evidence and coverage gap list, and a recommendation on integration scope.</dd></div>
            </dl>
            <a className="home-button home-secondary" href={supportLink} data-pilot="" data-cta="pilot_section_request">Request a pilot <span aria-hidden="true">↗</span></a>
          </section>

          <section id="pricing" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="enterprise-plans" className="home-anchor" />
              <header className="home-section-heading"><p className="home-overline">API and pricing</p><h2>From parts finding to repair intelligence</h2><p>Pick a workspace by the decisions your team needs to make. Plans have a monthly base fee and charges for eligible token usage.</p></header>
              <AgentCheckoutSelection>
                <ol className="commerce-tiers" aria-label="Professional workspace plans">
                  {agentPilotPlans.map((tier) => (
                    <li key={tier.id}>
                      <h3>{tier.name}</h3><p>{tier.description}</p>
                      <p className="commerce-plan-price"><strong>${tier.monthlyFeeUsd}</strong> / month</p>
                      <p className="commerce-plan-rate">+ {agentTokenRate(tier)} / 1M tokens</p>
                      <PlanFeatures items={tier.features} />
                      <AgentCheckoutButton plan={{ id: tier.id, name: tier.name }} className={`home-button ${tier.id === "better" ? "home-primary" : "home-secondary"}`} cta={`pricing_${tier.id}`} />
                    </li>
                  ))}
                </ol>
              </AgentCheckoutSelection>
              <aside className="enterprise-free">
                <div><h3>Free</h3><p>Consumer assistant for drivers and enthusiasts.</p></div>
                <a className="home-button home-secondary" href={freeAssistantHref} data-cta="pricing_free_assistant">Open free assistant</a>
              </aside>
              <p className="commerce-pricing-note">The consumer assistant is for personal use. Professional workspaces include catalog uploads and itemized usage. Sandbox credentials allow up to {SANDBOX_MAX_REQUESTS_PER_WINDOW} requests per hour per provisioned operation against approved sample data. Production API permissions and allowances are scoped separately.</p>
              <p className="commerce-pricing-note"><a href="#pilot" data-pilot="api" data-cta="pricing_production_api">Request API access</a> or <a href={signupHref} data-cta="pricing_sandbox">try the API sandbox</a>.</p>
              <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
