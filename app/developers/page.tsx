import { PartnerExperienceGrid } from "@/components/developers/PartnerExperienceGrid";
import Link from "next/link";
import { EngineeringBench } from "@/components/developers/showcase/EngineeringBench";
import { benchExamples } from "@/components/developers/showcase/bench-examples";
import { CapabilityExplorer, DiagnosticCases } from "@/components/developers/showcase/CapabilityExplorer";
import { BenchmarkResults } from "@/components/developers/showcase/BenchmarkResults";
import { UsageEstimator } from "@/components/developers/showcase/UsageEstimator";
import { EvidenceDetails } from "@/components/developers/showcase/EvidenceDetails";
import {
  SERVICE_SHOP_DIAGNOSTIC_CASES,
  evaluateServiceShopDiagnosticDemo,
} from "@/modules/intelligence-orchestration/application/service-shop-diagnostic-demo";
import { IntelligencePlayground } from "@/components/developers/IntelligencePlayground";
import { DEVELOPER_WORKSPACE_OFFERS } from "@/modules/enterprise/domain/workspace-offers";
import { measureBench } from "./measure";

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
  return (
    <main className="showcase">
      <div className="show-hero">
        <div className="show-intro">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>
            Automotive reasoning
            <br />
            for the parts counter<span>.</span>
          </h1>
          <p>
            Connect a driver’s symptoms and measurements to the next diagnostic check, then find parts
            supported by your catalog.
          </p>
          <div className="show-actions">
            <Link className="show-primary" href="/developers/assistant">
              Try the intelligence <span aria-hidden="true">↗</span>
            </Link>
            <a href="#integration">Explore integration ↓</a>
          </div>
          <Link className="show-textlink" href="/developers/docs">
            View documentation →
          </Link>
        </div>
        <EngineeringBench initial={initial} />
      </div>
      <nav className="show-index" aria-label="Showcase sections">
        {[
          ["Capabilities", "capabilities"],
          ["Applications", "applications"],
          ["Benchmarks", "benchmarks"],
          ["Integration", "integration"],
          ["Licensing", "licensing"],
          ["Specification", "specification"],
        ].map(([l, id]) => (
          <a key={id} href={`#${id}`}>
            {l}
          </a>
        ))}
      </nav>
      <CapabilityExplorer
        diagnosis={<DiagnosticCases cases={cases} />}
        identity={
          <div className="show-example">
            <p className="show-tag">Vehicle resolution · sandbox identities</p>
            <h3>Start with the exact vehicle</h3>
            <p>
              A VIN can identify the make, model and year. Variant or modified equipment may still need
              confirmation before a part can be selected.
            </p>
            <IntelligencePlayground partner="parts-retailers" />
          </div>
        }
      />
      <section id="applications" className="show-section">
        <p className="show-tag">Enterprise applications</p>
        <h2>Find your workflow</h2>
        <PartnerExperienceGrid />
      </section>
      <BenchmarkResults />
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
              Follow-up turns carry the conversation ID and previous run ID. Reuse the turn’s idempotency key
              when retrying.
            </p>
            <a href="#fitment-inquiry">Test a fitment inquiry</a>
            <Link href="/developers/api#parts-enquiries">Server integration guide →</Link>
          </div>
        </div>
      </section>
      <section className="show-section" id="licensing">
        <p className="show-tag">Commercial evaluation</p>
        <h2>Estimate monthly usage</h2>
        <p>
          Set your expected inquiry volume and mix of operations. The estimate uses the pilot’s shadow billing
          rules.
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
      </section>
      <section className="show-section" id="specification">
        <p className="show-tag">Technical specification</p>
        <h2>Intelligence system card</h2>
        <EvidenceDetails
          title="Capabilities, coverage and limits"
          rows={[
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
    </main>
  );
}
