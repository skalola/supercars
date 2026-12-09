import Image from "next/image";
import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { UseCases } from "@/components/developers/homepage/UseCases";
import { Benchmarks } from "@/components/developers/homepage/Benchmarks";
import { PlaygroundDisclosure } from "@/components/developers/homepage/PlaygroundDisclosure";
import { contactEmail } from "./homepage-config";
import { agentPilotPlans, agentTokenRate, enterprisePilotPath, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { AgentCheckoutButton, AgentCheckoutSelection } from "@/components/enterprise-billing/AgentCheckoutButton";
import { PlanFeatures } from "@/components/enterprise-billing/PlanFeatures";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer, ComponentGraph } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram, VerificationDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { KnowledgeLifecycle, CommerceEcosystem } from "@/components/developers/commerce/LifecycleDiagrams";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { commerceSteps } from "@/components/developers/commerce/pilot-workflow";

type Search = Promise<{ plan?: string | string[]; sample?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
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
  const signedIn = Boolean((await auth())?.user?.id);
  const sandboxPath = enterprisePilotPath(findAgentPilotPlan("good"));
  const signupHref = signedIn ? sandboxPath : loginHref(sandboxPath, true);
  return (
    <div className="developer-home">
      <main className="commerce-home-layout">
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

        <div className="commerce-story-content">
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
              <header className="home-section-heading"><p className="home-overline">API and pricing</p><h2>From parts finding to repair intelligence</h2><p>Start with the free assistant or choose a paid workspace with a monthly base fee and usage-based token billing.</p></header>
              <AgentCheckoutSelection>
                <ol className="commerce-tiers" aria-label="Assistant and workspace plans">
                  <li>
                    <h3>Free</h3><p>For drivers and enthusiasts.</p>
                    <p className="commerce-plan-price"><strong>$0</strong></p>
                    <p className="commerce-plan-rate">Free consumer assistant</p>
                    <PlanFeatures items={["Automotive questions and troubleshooting", "Maintenance and repair guidance"]} />
                    <a className="home-button home-secondary" href={freeAssistantHref} data-cta="pricing_free_assistant">Open free assistant</a>
                  </li>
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
              <p className="commerce-pricing-note">Every paid workspace includes catalog uploads, itemized token usage, and API sandbox access.</p>
              <p className="commerce-pricing-note"><a href="#pilot" data-pilot="api" data-cta="pricing_production_api">Request API access</a> or <a href={signupHref} data-cta="pricing_sandbox">try the API sandbox</a>.</p>
              <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
