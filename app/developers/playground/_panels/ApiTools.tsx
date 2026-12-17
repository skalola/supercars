import { apiConsoleHref } from "@/lib/developer-console-path";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import { FitmentInquiryPreview } from "@/components/developers/FitmentInquiryPreview";
import Link from "next/link";

const tools = [
  ["Fitment sandbox", "Check supplier evidence and installed parts on a sample vehicle.", "/developers/playground/fitment"],
  ["Documentation", "Read API contracts and examples.", "/developers/docs"],
  ["Playground", "Test requests with a sandbox API key.", "/developers/playground?mode=api"],
  ["Credentials", "Manage credentials and review usage.", apiConsoleHref("parts")],
  ["Integrations", "Validate partner data and inspect adapters.", apiConsoleHref("integrations")],
];

export default function ApiPage() {
  return <>
    <DeveloperPageHeading level={2} title="API" description="Explore parts inquiries, service integrations, and organization usage." />
    <section id="parts-enquiries" className="developer-card">
      <h2>Parts inquiries</h2>
      <Link href="#fitment-inquiry">Test a fitment inquiry</Link>
      <p>Submit an inquiry using <code>POST /api/v1/parts/enquiries</code>. Include an authorized dataset revision, the inquiry message, and an optional vehicle. Use a new idempotency key for each new inquiry.</p>
      <p>Add <code>solutionVersion: &quot;1.0&quot;</code> to request structured requirements and baskets. To revise a basket, send a new idempotency key, the same solution version, the conversation ID, and the most recent run ID as <code>replyToRunId</code>.</p>
      <p>Use a test credential scoped to Ferrari for the synthetic 458 and 488 demo. Use a live credential and an approved company dataset for company inquiries.</p>
      <details><summary>Retailer server integration</summary>
        <p>To rehearse in a separate retailer-branded site, run <code>node examples/retailer-embed/server.mjs</code> from the reference checkout with your sandbox credential and dataset revision in the server environment. Open <code>http://127.0.0.1:4176</code>.</p>
        <p>Keep the credential on your server. Your end users use your interface and do not need a SupercarDash account. Keep the returned conversation and run IDs on your server, along with the idempotency key for each pending turn.</p>
        <pre className="developer-api-example">{`POST https://supercardash.com/api/v1/parts/enquiries
Authorization: Bearer <server-side credential>
Idempotency-Key: <new key for this turn>
Content-Type: application/json

{
  "solutionVersion": "1.0",
  "datasetRevisionId": "<authorized revision>",
  "message": "I need four front brake pads for a 2014 Ferrari 458 Italia. OEM only."
}`}</pre>
        <p>Read <code>data.solution.clarification</code> and <code>data.solution.requirements</code>. To answer the clarification, submit the same version with the returned <code>conversationId</code>, the latest <code>runId</code> as <code>replyToRunId</code>, and the customer’s answer as <code>message</code>. Use a new idempotency key for the answer. Use the original key if retrying the same turn.</p>
        <p>When <code>data.solution.basket</code> is present, render its lines and available total in your own interface. A reviewable basket does not reserve stock or create an order.</p>
      </details>
      <Link href={apiConsoleHref("parts")}>Manage credentials and access</Link>
    </section>
    <section className="developer-section" id="service-shop">
      <h2>Service Shop integration</h2>
      <p>Start with the Service Shop test key and a documented sandbox vehicle. Embed a service preview using the existing intelligence contract and the <code>maintenance:read</code> scope.</p>
      <details><summary>Service assessment request</summary>
        <pre className="developer-api-example">{`POST https://supercardash.com/api/v1/intelligence/evaluate
Authorization: Bearer <server-side service key>
Content-Type: application/json

{
  "product": "SERVICE",
  "vehicle": { "mode": "MODEL", "make": "Ferrari", "model": "F430", "year": 2008 },
  "mileage": 32000,
  "serviceRecords": [{ "mileage": 20000, "description": "[Synthetic scheduled inspection]" }]
}`}</pre>
        <p>Render <code>data.recommendations</code> with its evidence and check <code>data.disposition</code>. When the result is <code>ABSTAIN</code>, keep any missing attributes visible and ask for the required service record.</p>
        <p>Sandbox intervals are synthetic. Production schedules must pass source rights and coverage checks. Mechanic diagnosis remains gated.</p>
      </details>
      <div className="developer-workflow-nav"><Link href="/developers#ecosystem">See the Service demo</Link><Link href={apiConsoleHref("service")}>Get a test key</Link></div>
    </section>
    <section className="developer-section" id="parts-usage">
      <h2>Parts Inquiries usage</h2>
      <p>Read your organization’s draft usage statement with <code>GET /api/v1/parts/usage?month=YYYY-MM</code> and a live key with <code>parts:usage:read</code>. The month is UTC. Omitting it returns the current month.</p>
      <p>A statement includes measured input and output tokens, deterministic inquiries, and draft overage. Usage remains in shadow mode. Download a run-level CSV from your organization’s billing page from the Parts test key tab.</p>
    </section>
    <div className="developer-card-grid">{tools.map(([title, description, segment]) => (
      <article className="developer-card" key={segment}><h2>{title}</h2><p className="developer-muted">{description}</p><Link href={segment}>Open {title.toLowerCase()}</Link></article>
    ))}</div>
    <FitmentInquiryPreview />
  </>;
}
