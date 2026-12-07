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
import { apiExampleBody, contactEmail, fitmentEndpoint, fitmentFixture, pricing, sandboxLogin } from "./homepage-config";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { startEnterpriseWorkspace } from "./plans/start-workspace";

type Search = Promise<{ plan?: string | string[]; sample?: string | string[] }>;
const supportLink = `mailto:${contactEmail}`;
const footerLinks = [
  ["Product", [["Fitment resolution", "#product"], ["Benchmarks", "#benchmarks"], ["Playground", "#pilot-demo"], ["Workspace", "/developers/console"], ["API docs", "/developers/docs"]]],
  ["Company", [["SupercarDash", "https://supercardash.com"], ["Use cases", "#use-cases"]]],
  ["Security", [["Security posture", "#security"], ["Model card", "#model-card"]]],
  ["Legal", [["Privacy policy", "https://supercardash.com/legal/privacy"], ["Terms of use", "https://supercardash.com/legal/terms"]]],
  ["Contact", [["Request a pilot", "#pilot"], ["Email our team", supportLink]]],
] as const;

const apiCurl = `curl -X POST ${fitmentEndpoint} \\
  -H "Authorization: Bearer $SCD_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(apiExampleBody, null, 2)}'`;
const apiJs = `const response = await fetch("${fitmentEndpoint}", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + process.env.SCD_API_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${JSON.stringify(apiExampleBody, null, 2)}),
});
if (!response.ok) throw new Error("Fitment request failed: " + response.status);
const result = await response.json();`;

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
          <a href="https://supercardash.com" className="home-wordmark" data-cta="header_main_site" aria-label="SupercarDash main site">
            {/* A small, local logo needs no image optimizer. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/developer-mark.webp" width="30" height="30" alt="" />
            <span>SupercarDash <small>Developers</small></span>
          </a>
          <nav aria-label="Developer platform" className="home-menu">
            <a href="#product" data-cta="nav_product">Product</a>
            <a href="#use-cases" data-cta="nav_use_cases">Use cases</a>
            <a href="#benchmarks" data-cta="nav_benchmarks">Benchmarks</a>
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
        <section id="overview" className="home-container home-hero">
          <div>
            <p className="home-overline"><span className="home-signal" aria-hidden="true" /> Adaptive automotive intelligence</p>
            <h1>Verified parts fitment <em>from VIN to cart.</em></h1>
            <p className="home-lede">Give automakers, parts teams, and developers one evidence-backed workflow in place of manual VIN, work order, and catalog lookups.</p>
            <div className="home-actions">
              <a className="home-button home-primary" href="#pilot" data-pilot="" data-cta="hero_pilot">Request a pilot <span aria-hidden="true">↗</span></a>
              <a className="home-button home-secondary" href="#pilot-demo" data-cta="hero_playground">Try the playground <span aria-hidden="true">↓</span></a>
            </div>
          </div>
          <figure className="home-decision" aria-label="Fitment decision using illustrative application data">
            <div className="home-decision-head"><span><span className="home-signal" aria-hidden="true" /> Sample fitment decision</span><span className="home-mono">{fitmentFixture.workOrder}</span></div>
            <div className="home-decision-vehicle"><span className="home-overline">Vehicle resolved</span><strong>{fitmentFixture.vehicle.year} {fitmentFixture.vehicle.make} {fitmentFixture.vehicle.model}</strong><span className="home-mono">{fitmentFixture.vehicle.vinLabel}</span></div>
            <div className="home-decision-evidence">
              <div><span>Work order</span><strong>{fitmentFixture.compatiblePackage} brakes</strong></div>
              <div><span>Catalog rule</span><strong>{fitmentFixture.compatiblePackage} required</strong></div>
            </div>
            <figcaption><div><span className="home-positive">✓ Fitment confirmed</span><strong>{fitmentFixture.component}</strong></div><span className="home-mono">{fitmentFixture.partNumber}</span></figcaption>
          </figure>
        </section>

        <section aria-label="Platform proof and coverage" className="home-trust-band">
          <dl className="home-container home-trust">
            <div><dt>Design partners</dt><dd className="home-placeholder">{"{{LOGOS: approved design partners}}"}</dd></div>
            <div><dt>Vehicle coverage</dt><dd className="home-placeholder">{"{{makes covered}}"}</dd></div>
            <div><dt>VIN resolution</dt><dd className="home-placeholder">{"{{VINs resolved}}"}</dd></div>
            <div id="security"><dt>Security posture</dt><dd className="home-placeholder">{"{{SECURITY: verified controls and policies}}"}</dd></div>
          </dl>
        </section>

        <section id="product" className="home-container home-section">
          <span id="adaptive" className="home-anchor" />
          <header className="home-section-heading">
            <p className="home-overline">Product</p>
            <h2>When the VIN leaves a question</h2>
            <p>Compare the service record with the catalog rule. Change the brake package to see what the evidence supports.</p>
          </header>
          <FitmentTrace />
        </section>

        <section id="benchmarks" className="home-band">
          <div className="home-container home-section">
            <header className="home-section-heading"><p className="home-overline">Benchmarks</p><h2>Measure accuracy and review time</h2></header>
            <Benchmarks />
          </div>
        </section>

        <section id="use-cases" className="home-container home-section">
          <span id="applications" className="home-anchor" />
          <header className="home-section-heading"><p className="home-overline">Use cases</p><h2>Start with one workflow</h2></header>
          <UseCases />
        </section>

        <section id="integration" className="home-band">
          <div className="home-container home-section home-integration">
            <div className="home-section-heading">
              <p className="home-overline">Integration</p><h2>Call fitment from your application</h2>
              <p>Send a VIN and catalog part ID. Use the decision, evidence, and unresolved attributes in your approval flow. Request a key with the <code>fitment:evaluate</code> scope to run this endpoint.</p>
              <div className="home-actions">
                <a className="home-button home-secondary" href="/developers/docs" data-cta="integration_docs">Read the API docs <span aria-hidden="true">↗</span></a>
                <a href="#pilot" data-pilot="api" data-cta="integration_api_access">Request fitment API access</a>
              </div>
              <dl className="home-service-stats">
                <div><dt>API latency</dt><dd className="home-placeholder">{"{{METRIC: p95 fitment latency}}"}</dd></div>
                <div><dt>API uptime</dt><dd className="home-placeholder">{"{{METRIC: API uptime and window}}"}</dd></div>
              </dl>
            </div>
            <div className="home-panel home-code">
              <details open><summary data-cta="integration_curl">cURL · POST /api/v1/fitment/evaluate</summary><pre tabIndex={0}><code>{apiCurl}</code></pre></details>
              <details><summary data-cta="integration_javascript">JavaScript · server-side Fetch</summary><pre tabIndex={0}><code>{apiJs}</code></pre></details>
            </div>
          </div>
        </section>

        <section id="model-card" className="home-container home-section">
          <span id="brain" className="home-anchor" />
          <header className="home-section-heading">
            <p className="home-overline">Model card</p>
            <h2>How the agent reaches a decision</h2>
            <p>The planner uses automotive knowledge to choose targeted calculations and catalog checks. An evidence check decides what to confirm, ask, or escalate. Verified outcomes can inform future checks.</p>
          </header>
          <dl className="home-panel home-model">
            <div><dt>Intended use</dt><dd>Vehicle resolution, maintenance triage, fitment review, and draft quotes or carts.</dd></div>
            <div><dt>Inputs and outputs</dt><dd>VINs, service records and catalog applications produce decisions, evidence references, and follow-up questions.</dd></div>
            <div><dt>Coverage</dt><dd className="home-placeholder">{"{{COVERAGE: validated markets, model years, and part categories}}"}</dd></div>
            <div><dt>Out of scope</dt><dd>Final safety, repair, installation, warranty and purchasing decisions.</dd></div>
            <div><dt>Human oversight</dt><dd>Review unresolved or conflicting evidence. A person approves safety-critical repairs and final orders.</dd></div>
          </dl>
        </section>

        <section id="pilot" className="home-band">
          <div className="home-container home-section">
            <header className="home-section-heading"><p className="home-overline">Pilot</p><h2>Validate it with your own cases</h2></header>
            <div className="home-pilot-grid">
              <article className="home-panel"><h3>What you bring</h3><p>A representative VIN set, the relevant catalog or service data, and known outcomes for review.</p></article>
              <article className="home-panel"><h3>What we measure</h3><p>Fitment accuracy, time per case, and clarification rate against an agreed baseline.</p></article>
              <article className="home-panel"><h3>Timeline</h3><p>Scope and data review → run the cases → review results together.</p><p className="home-placeholder">{"{{TIMELINE: pilot duration after data approval}}"}</p></article>
            </div>
            <div className="home-actions">
              <a className="home-button home-primary" href={supportLink} data-pilot="" data-cta="pilot_section_request">Request a pilot <span aria-hidden="true">↗</span></a>
              <a href={supportLink} data-cta="pilot_section_email">Email our team</a>
            </div>
            <div id="playground">
              <div id="pilot-demo" className="home-playground">
              <h3>Try it with a sample document</h3>
              <p>Test a maintenance list, catalog application file, or retail inquiry in the playground.</p>
              <Suspense fallback={<p role="status">Loading the playground…</p>}><Playground searchParams={searchParams} /></Suspense>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="home-container home-section">
          <span id="enterprise-plans" className="home-anchor" />
          <header className="home-section-heading">
            <p className="home-overline">Pricing</p><h2>Choose by workflow volume</h2>
            <p>Workspace fees are monthly. We’ll confirm capacity and commercial terms before plan activation.</p>
          </header>
          <div className="home-pricing">
            {pricing.map((plan) => (
              <article key={plan.name} className="home-panel" data-featured={plan.name === "Growth"}>
                <h3>{plan.name}</h3>
                <p className="home-price">{plan.monthlyUsd !== null ? <>${plan.monthlyUsd}<span> / month</span></> : "Contact us"}</p>
                <p className={plan.loginPlan ? "home-placeholder" : undefined}>{plan.volume}</p>
                <p>{plan.summary}</p>
                {plan.loginPlan ? (
                  <a className="home-button home-secondary" href={sandboxLogin(plan.loginPlan, true, loginOrigin)} data-cta={`pricing_${plan.name.toLowerCase()}_signup`}>Start in the sandbox</a>
                ) : (
                  <a className="home-button home-primary" href="#pilot" data-pilot="" data-cta="pricing_enterprise_pilot">Discuss enterprise</a>
                )}
              </article>
            ))}
          </div>
          <Suspense><SandboxSignup searchParams={searchParams} loginOrigin={loginOrigin} /></Suspense>
        </section>

        <section id="faq" className="home-band">
          <div className="home-container home-section home-faq">
            <header className="home-section-heading"><p className="home-overline">FAQ</p><h2>Before you get started</h2></header>
            <div>
              <details className="home-disclosure"><summary data-cta="faq_vin">What happens when the VIN is incomplete?</summary><p>The agent identifies what is unresolved and asks for the missing detail. Candidate fitment stays unconfirmed until the evidence supports it.</p></details>
              <details className="home-disclosure"><summary data-cta="faq_access">Can my team test this before signing a contract?</summary><p>Use the document playground or create a sandbox account for test credentials and sample inquiries.</p></details>
              <details className="home-disclosure"><summary data-cta="faq_documents">Which files can I use in the document sample?</summary><p>The analyzer accepts CSV and plain-text records. The sample runs in your browser and keeps the file there.</p></details>
              <details className="home-disclosure"><summary data-cta="faq_orders">Does the agent place orders?</summary><p>The retail workflow can prepare a draft cart for review. Your team controls the final purchase.</p></details>
            </div>
          </div>
        </section>

        <section className="home-container home-final">
          <p className="home-overline">SupercarDash Developers</p>
          <h2>Bring us the fitment cases your team still checks by hand.</h2>
          <div className="home-actions">
            <a className="home-button home-primary" href="#pilot" data-pilot="" data-cta="final_pilot">Request a pilot <span aria-hidden="true">↗</span></a>
            <a className="home-button home-secondary" href={signupHref} data-cta="final_signup">Create a sandbox account</a>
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
