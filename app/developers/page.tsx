import Image from "next/image";
import { identityStudies } from "@/components/developers/showcase/identity-study";
import type { ReactNode } from "react";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { InquiryReplay } from "@/components/developers/showcase/InquiryReplay";
import {
  VehicleStudy,
  LifetimeStudy,
  FitmentStudy,
  VerificationStudy,
  AdaptiveStudy,
  ApplicationsStudy,
} from "@/components/developers/showcase/VehicleStudies";
import {
  componentStudy,
  components,
  verificationStudies,
} from "@/components/developers/showcase/vehicle-lab";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { RequestCode } from "@/components/developers/showcase/RequestCode";
import { FitmentInquiryPreview } from "@/components/developers/FitmentInquiryPreview";
import { DemandRecoveryDemo } from "@/components/developers/DemandRecoveryDemo";
import Link from "next/link";
import { EngineeringBench } from "@/components/developers/showcase/EngineeringBench";
import { benchExamples } from "@/components/developers/showcase/bench-examples";
import { DiagnosticCases } from "@/components/developers/showcase/CapabilityExplorer";
import { BenchmarkResults } from "@/components/developers/showcase/BenchmarkResults";
import { UsageEstimator } from "@/components/developers/showcase/UsageEstimator";
import { EvidenceDetails } from "@/components/developers/showcase/EvidenceDetails";
import {
  SERVICE_SHOP_DIAGNOSTIC_CASES,
  evaluateServiceShopDiagnosticDemo,
} from "@/modules/intelligence-orchestration/application/service-shop-diagnostic-demo";
import { DEVELOPER_WORKSPACE_OFFERS } from "@/modules/enterprise/domain/workspace-offers";
import {
  SANDBOX_MAX_REQUESTS_PER_WINDOW,
  SANDBOX_MIN_WINDOW_SECONDS,
} from "@/modules/enterprise/domain/sandbox-policy";
import { measureBench } from "./measure";

function Chapter({
  id,
  label,
  title,
  intro,
  children,
}: {
  id: string;
  label: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section className="show-section editorial-chapter" id={id}>
      <p className="show-tag">{label}</p>
      <h2>{title}</h2>
      <p className="chapter-intro">{intro}</p>
      {children}
    </section>
  );
}

export default async function DeveloperLandingPage() {
  const initial = await Promise.all(benchExamples.map((s) => measureBench(s.id, s.a, s.b)));
  const cases = SERVICE_SHOP_DIAGNOSTIC_CASES.map((s) => {
    const { nextCheck } = evaluateServiceShopDiagnosticDemo(s.id);
    return {
      label: s.label,
      observation: s.detail,
      check: nextCheck?.action,
      condition: nextCheck?.prerequisite,
      safety: nextCheck?.safety,
    };
  });
  const parts = components.map((name) => ({
    name,
    known: componentStudy(name, true),
    other: componentStudy(name, "other"),
    unknown: componentStudy(name, false),
  }));
  const brakes = parts[0];
  return (
    <main className="showcase editorial">
      <section id="overview" className="editorial-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>
            Automotive intelligence that evolves with every vehicle<span>.</span>
          </h1>
          <p>
            Connect factory identity, service evidence and installed equipment to the parts that fit a vehicle
            today.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#capabilities">
              Explore the intelligence ↓
            </a>
            <a href="#playground">Try the developer playground ↗</a>
          </div>
        </div>
        <figure className="vehicle-hero">
          <Image
            src="/images/models/ferrari/458-italia/hero.jpg"
            width={900}
            height={900}
            loading="eager"
            sizes="(max-width:760px) 100vw, 46vw"
            alt="Ferrari 458 Italia on track"
          />
          <figcaption>
            Ferrari 458 Italia <span>Model illustration</span>
          </figcaption>
        </figure>
        <div className="identity-flow" aria-label="How a fitment decision is made">
          <div>
            <small>Vehicle identity</small>
            <strong>458 Italia</strong>
          </div>
          <i aria-hidden="true">→</i>
          <div>
            <small>Evidence check</small>
            <strong>Brake package</strong>
          </div>
          <i aria-hidden="true">→</i>
          <div>
            <small>Adaptive result</small>
            <strong>Current fitment</strong>
          </div>
        </div>
      </section>
      <div className="editorial-body">
        <ChapterNav />
        <div className="chapters">
          <Chapter
            id="capabilities"
            label="Automotive intelligence"
            title="Follow a parts inquiry."
            intro="Trace a real response from the synthetic retailer catalog. Each step reveals a recorded field behind the answer."
          >
            <InquiryReplay />
            <details>
              <summary>Workshop investigation and engineering tools</summary>
              <DiagnosticCases cases={cases} />
              <EngineeringBench initial={initial} />
            </details>
          </Chapter>
          <Chapter
            id="vehicle"
            label="Vehicle resolution"
            title="A VIN is the starting point."
            intro="Explore which attributes the sandbox vehicles establish and which require a separate record."
          >
            <VehicleStudy studies={await identityStudies()} />
          </Chapter>
          <Chapter
            id="lifetime"
            label="Lifetime VIN intelligence"
            title="Same VIN. Different equipment."
            intro="Follow one illustrative vehicle through installation, inspection and removal. Select an event to compare its factory identity with its documented condition."
          >
            <LifetimeStudy />
            <details>
              <summary>Run the service history example</summary>
              <DemandRecoveryDemo />
            </details>
          </Chapter>
          <Chapter
            id="fitment"
            label="Parts and fitment resolution"
            title="Check the installed configuration."
            intro="Select a component from the synthetic catalog. Answer the equipment question to see how it changes the application decision."
          >
            <FitmentStudy parts={parts} />
            <FitmentInquiryPreview />
          </Chapter>
          <Chapter
            id="verification"
            label="Automated knowledge verification"
            title="Put the evidence under test."
            intro="Inspect the actual catalog validators operating on deliberately incomplete or conflicting records. Each outcome belongs to the specific check shown."
          >
            <VerificationStudy cases={verificationStudies()} />
          </Chapter>
          <Chapter
            id="adaptive"
            label="Adaptive intelligence"
            title="See what new evidence changes."
            intro="One installation record changes the inputs to the shared fitment evaluator. Step through the effect on a front brake pad."
          >
            <AdaptiveStudy before={brakes.unknown[0].result.status} after={brakes.known[0].result.status} />
          </Chapter>
          <BenchmarkResults />
          <Chapter
            id="applications"
            label="Applications"
            title="One vehicle, different decisions."
            intro="Explore how the same evidence supports different decisions across the vehicle lifecycle."
          >
            <ApplicationsStudy />
          </Chapter>
          <Chapter
            id="playground"
            label="Developer playground"
            title="Run your own inquiry."
            intro="Explore a recorded example or edit a request and run it in your authenticated sample workspace."
          >
            <EmbeddedPlayground />
            <div className="show-actions">
              <Link href="/developers/assistant">Open the full retailer assistant →</Link>
              <Link href="/developers/playground">Credentialed VIN sandbox →</Link>
            </div>
          </Chapter>
          <section className="show-section" id="integration">
            <p className="show-tag">Integration</p>
            <h2>Bring the agent into your platform</h2>
            <div className="show-columns">
              <div>
                <p>
                  Keep the customer in your interface. Send their inquiry from your server with an
                  organization-scoped key and an authorized catalog revision.
                </p>
                <ol className="show-steps">
                  <li>
                    <Link href="/developers/assistant">Run a sample inquiry</Link>
                  </li>
                  <li>
                    <Link href="/developers/data">Evaluate your catalog</Link>
                  </li>
                  <li>
                    <Link href="/developers/results">Review pilot results</Link>
                  </li>
                  <li>
                    <Link href="/developers/console">Manage credentials and access</Link>
                  </li>
                </ol>
              </div>
              <div className="show-contract">
                <p className="show-tag">Retailer HTTP API</p>
                <code>POST /api/v1/parts/enquiries</code>
                <p>
                  Follow-up turns carry the conversation ID and previous run ID. Reuse the turn’s idempotency
                  key when retrying.
                </p>
                <a href="#fitment-inquiry">Test a fitment inquiry</a>
                <Link href="/developers/api#parts-enquiries">Server integration guide →</Link>
              </div>
            </div>
            <details>
              <summary>API examples in three languages</summary>
              <RequestCode />
            </details>
            <details className="economics" id="licensing">
              <summary>Licensing and usage estimator</summary>
              <p className="show-tag">Commercial evaluation</p>
              <h2>Estimate monthly usage</h2>
              <p>
                Set your expected inquiry volume and mix of operations. The estimate uses the pilot’s shadow
                billing rules.
              </p>
              <UsageEstimator />
              <details>
                <summary>Enterprise licensing options</summary>
                <dl>
                  {DEVELOPER_WORKSPACE_OFFERS.map((o) => (
                    <div key={o.id}>
                      <dt>{o.name}</dt>
                      <dd>
                        {o.audience} · {o.includes.join(", ")}. Subject to contract and production approval.
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            </details>
          </section>
          <section className="show-section" id="specification">
            <p className="show-tag">Technical specification</p>
            <h2>Intelligence system card</h2>
            <EvidenceDetails
              title="Capabilities, coverage and limits"
              rows={[
                {
                  label: "API access",
                  value:
                    "Vehicle resolution and parts inquiries use scoped bearer credentials for server integrations. The embedded sample uses the signed-in account and a tenant-scoped revision.",
                },
                {
                  label: "Usage controls",
                  value: `Sandbox API keys allow up to ${SANDBOX_MAX_REQUESTS_PER_WINDOW} requests per window of at least ${SANDBOX_MIN_WINDOW_SECONDS / 60} minutes. Organization allowances can be lower. The assistant applies separate per-user and provider budgets.`,
                },
                { label: "Evaluated version", value: "Development snapshot 270c399 · December 5, 2026." },
                {
                  label: "Execution",
                  value:
                    "Shared automotive orchestration combines deterministic domain tools with bounded model inference. Hosted reasoning uses a configured Groq model. The reported measurement study used Apple’s on-device model.",
                },
                {
                  label: "Inputs and outputs",
                  value:
                    "Text inquiries, vehicle identity, measurements and permitted catalog records. Outputs can include a diagnostic check, calculation, fitment condition, stock record or clarification.",
                },
                {
                  label: "Evidence and memory",
                  value:
                    "Investigations retain relevant observations. Publication, tenant, vehicle and channel permissions control knowledge access. Reusable diagnostic skills and the published-graph planner are under pilot evaluation.",
                },
                {
                  label: "Coverage",
                  value:
                    "The public examples use synthetic passenger-car configurations. Regional and vehicle-specific coverage depends on the authorized source edition. Broad interchange and OEM procedure coverage are unverified.",
                },
                {
                  label: "Safety and availability",
                  value:
                    "Urgent symptoms can trigger escalation. A conditional recommendation requires vehicle-specific verification before repair. Production access requires approved data, credentials and product gates. Blind A1–A8 and verified field outcomes are pending.",
                },
              ]}
            />
            <div className="show-actions">
              <Link href="/developers/assistant">Open playground →</Link>
              <Link href="/developers/console">Enterprise access →</Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
