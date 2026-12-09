import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { FitmentTrace } from "@/components/developers/homepage/FitmentTrace";
import { enterprisePilotPath, findAgentPilotPlan, freeAssistantHref } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages, IntelligencePaths } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

import { ConfigurationExplorer, ComponentGraph, VehicleDrawing } from "@/components/developers/commerce/VehicleDiagrams";
import { MaintenanceDiagram, RepairDiagram, FitmentDiagram } from "@/components/developers/commerce/IntelligenceDiagrams";
import { ServiceHandoff, VehicleHistory } from "@/components/developers/commerce/LifecycleDiagrams";
import { GuidedPilot } from "@/components/developers/commerce/GuidedPilot";
import { pilotVehicles } from "@/components/developers/commerce/pilot-workflow";

import { EnterpriseSolutions } from "@/components/developers/commerce/EnterpriseSections";
import { EnterpriseEvidence, EnterpriseTrust } from "@/components/developers/commerce/EnterpriseEvidence";
import { RequestCode } from "@/components/developers/showcase/RequestCode";
import { ENTERPRISE_API_VERSION } from "@/modules/enterprise/presentation/api-response";

type Search = Promise<{ plan?: string | string[] }>;
const journey = [
  ["product", "Know the car"],
  ["capabilities", "Understand the job"],
  ["verification", "Find the right parts"],
  ["ecosystem", "Connect to service"],
  ["brain", "Keep the history"],
] as const;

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
              <p className="home-lede">Know the actual vehicle, find the right parts, connect with service shops and keep its history in one place.</p>
              <div className="home-actions">
                <a className="home-button home-primary" href="#integration" data-cta="hero_try_supercardash">Try SupercarDash <span aria-hidden="true">↓</span></a>
                <a className="home-button home-secondary" href="/developers/docs" data-cta="hero_docs">Explore the API <span aria-hidden="true">↗</span></a>
              </div>
              <a className="enterprise-quiet-link" href="#pricing" data-cta="hero_pricing">Compare plans</a>
            </div>
            <figure className="commerce-board enterprise-hero-drawing">
              <div className="commerce-board-label"><span><i /> {pilotVehicles[0].label}</span><span>ILLUSTRATIVE</span></div>
              <VehicleDrawing selected={1} affected={["Brakes"]} />
              <figcaption>
                <strong>From vehicle to next service</strong>
                <p className="commerce-note">VIN, service records and installed parts</p>
                <ol className="commerce-mini-flow lifecycle-loop" aria-label="Vehicle service lifecycle">{["Vehicle", "Maintenance and repair", "Parts", "Service shop", "Vehicle history", "Next service"].map(stage => <li key={stage}>{stage}{stage === "Next service" && <span aria-hidden="true"> ↻</span>}</li>)}</ol>
                <a href="#product" data-cta="hero_configuration">Compare configurations ↓</a>
              </figcaption>
            </figure>
          </div>
        </section>

        <nav className="home-container commerce-story-nav" aria-label="Commerce workflow">
          <ol>{journey.map(([id, short], index) => (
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

          <section id="product" className="commerce-section home-band">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>More than a VIN.</h2><p>Understand the vehicle as it exists today.</p></header>
              <ConfigurationExplorer />
              <p className="commerce-note">{pilotVehicles[0].label} · Factory identity from VIN · Installed equipment from service and installer records.</p>
              <details open id="configuration" className="home-disclosure">
                <summary data-cta="open_configuration_graph">Inspect the component graph</summary><ComponentGraph />
              </details>
            </div>
          </section>

          <section id="capabilities" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>Know what it needs.</h2><p>Connect vehicle history to the right maintenance and repair requirements.</p></header>
            <div className="commerce-needs">
              <MaintenanceDiagram />
              <div className="commerce-board commerce-objective">
                <div className="commerce-board-label"><span><i /> Technician work order</span><span>ILLUSTRATIVE</span></div>
                <h3>Replace front pads and rotors</h3>
                <dl className="enterprise-record">
                  <div><dt>Required</dt><dd>Front axle pad set, two rotors and cleaner</dd></div>
                  <div><dt>Check before ordering</dt><dd>Installed brake kit, clips, sensors and fasteners</dd></div>
                </dl>
              </div>
            </div>
          </section>

          <section id="verification" className="home-band commerce-section">
            <div className="home-container home-section">
              <span id="adaptive" className="home-anchor" />
              <span id="job-basket" className="home-anchor" />
              <header className="home-section-heading"><h2>Find what actually fits.</h2><p>Match the job to the vehicle’s installed configuration.</p></header>
              <div className="commerce-board commerce-basket-illustration"><RepairDiagram /></div>
              <div className="lifecycle-fitment"><FitmentTrace /></div>
              <details open className="home-disclosure"><summary>Compatibility outcomes</summary><FitmentDiagram /></details>
            </div>
          </section>

          <section id="ecosystem" className="home-container home-section commerce-section">
            <header className="home-section-heading"><h2>From cart to service bay.</h2><p>Bring the parts, quote and service shop together.</p></header>
            <ServiceHandoff />
          </section>

          <section id="brain" className="home-band commerce-section">
            <div className="home-container home-section">
              <header className="home-section-heading"><h2>Every service tells a story.</h2><p>Keep a living record of the vehicle, its parts and the work completed.</p></header>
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
              <header className="home-section-heading"><h2>Built on evidence. Designed for trust.</h2></header>
              <EnterpriseEvidence />
              <EnterpriseTrust />
              <details id="model-card" className="home-disclosure">
                <summary data-cta="model_card">Model card and oversight</summary>
                <IntelligencePaths />
              </details>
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
