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
          <p className="show-tag">SupercarDash Intelligence for automotive businesses</p>
          <h1>
            An automotive agent that knows how a vehicle has changed<span>.</span>
          </h1>
          <p>
            SupercarDash helps automakers, parts manufacturers and retailers use the vehicle’s history
            to make service and fitment decisions in their own systems.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#capabilities">
              Follow the decision ↓
            </a>
            <a href="#playground">Jump to the demo ↓</a>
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
            label="The business problem"
            title="Which brake pads should the parts counter quote?"
            intro="A retailer has the VIN for a 458 Italia and an inquiry for front brake pads. The factory build is only the starting point if the brakes have changed. Follow a recorded inquiry from the sample catalog to see what the agent needs before it can recommend a part."
          >
            <InquiryReplay />
            <details>
              <summary>Workshop investigation and engineering tools</summary>
              <DiagnosticCases cases={cases} />
              <EngineeringBench initial={initial} />
            </details>
          </Chapter>
          <Chapter
            id="lifetime"
            label="Lifetime VIN intelligence"
            title="Same VIN. Different equipment."
            intro="A lifetime VIN record ties later evidence to the same vehicle. Select an installation, inspection or removal to compare the factory build with the latest documented equipment in this sample timeline."
          >
            <LifetimeStudy />
          </Chapter>
          <Chapter
            id="adaptive"
            label="Inside the adaptive intelligence"
            title="The brain reassesses when the evidence changes."
            intro="The brain brings together vehicle identity, permitted service evidence and catalog rules. It checks what those inputs support and can ask a targeted question when a missing fact could change the result. Compare the same brake inquiry before and after an installation record confirms the brake package."
          >
            <AdaptiveStudy before={brakes.unknown[0].result.status} after={brakes.known[0].result.status} />
            <h3>One vehicle record across business systems</h3>
            <p>
              Repair agents often start with the job in front of them. SupercarDash can carry
              documented changes forward with the VIN. The same brake installation can inform a
              manufacturer’s service follow-up, a parts maker’s catalog check and a retailer’s quote.
              Each team can call the agent from its own system.
            </p>
          </Chapter>
          <Chapter
            id="fitment"
            label="Parts and fitment resolution"
            title="Check the installed configuration."
            intro="Confirm a brake package to see which catalog entries it supports and inspect the evidence behind the result. Try leaving the equipment unknown to see what the agent still needs."
          >
            <FitmentStudy parts={parts} />
            <FitmentInquiryPreview />
          </Chapter>
          <Chapter
            id="applications"
            label="Applications"
            title="One vehicle, different decisions."
            intro="Follow the same vehicle into three business workflows."
          >
            <ApplicationsStudy />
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
            id="verification"
            label="Automated knowledge verification"
            title="Put the evidence under test."
            intro="Inspect the actual catalog validators operating on deliberately incomplete or conflicting records. Each outcome belongs to the specific check shown."
          >
            <VerificationStudy cases={verificationStudies()} />
          </Chapter>
          <BenchmarkResults />
          <section className="show-section" id="integration">
            <p className="show-tag">Integration</p>
            <h2>Bring the agent into your platform</h2>
            <div className="show-columns">
              <div>
                <p>
                  Call the agent from your application so your team can use its fitment result or
                  clarification in the workflow they already use. Start with the free sample below.
                </p>
                <p>
                  The planned access model adds more capable paid agent tiers and token-metered
                  API usage for teams integrating at scale.
                </p>
              </div>
              <div className="show-contract">
                <p className="show-tag">Retailer HTTP API</p>
                <code>POST /api/v1/parts/enquiries</code>
                <p>
                  Follow-up turns carry the conversation ID and previous run ID. Reuse the turn’s idempotency
                  key when retrying.
                </p>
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
          </section>
          <Chapter
            id="playground"
            label="Developer playground"
            title="Try the agent on a parts inquiry."
            intro="Start free with the recorded brake inquiry. To change the request and run it live, sign in to your sample workspace."
          >
            <EmbeddedPlayground />
            <div className="show-actions">
              <Link href="/developers/assistant">Open the full retailer assistant →</Link>
              <Link href="/developers/playground">Credentialed VIN sandbox →</Link>
            </div>
          </Chapter>
        </div>
      </div>
    </main>
  );
}
