import Link from "next/link";

const tools = [
  ["Documentation", "Read API contracts and examples.", "docs"],
  ["Playground", "Test requests with a sandbox API key.", "playground"],
  ["Credentials", "Manage credentials and review usage.", "console"],
  ["Integrations", "Validate partner data and inspect adapters.", "integrations"],
];

export default function ApiPage() {
  return <main className="developer-main">
    <section className="developer-heading"><h1>API</h1></section>
    <section id="parts-enquiries" className="developer-card">
      <h2>Parts enquiries</h2>
      <p>Submit an enquiry using <code>POST /api/v1/parts/enquiries</code>. Include an authorized dataset revision, the enquiry message, and an optional vehicle. Use a new idempotency key for each new enquiry.</p>
      <p>Add <code>solutionVersion: &quot;1.0&quot;</code> to request structured requirements and baskets. To revise a basket, send a new idempotency key, the same solution version, the conversation ID, and the most recent run ID as <code>replyToRunId</code>.</p>
      <p>Use a test credential scoped to Ferrari for the synthetic 458 and 488 demo. Use a live credential and an approved company dataset for company enquiries.</p>
      <Link href="/developers/console">Manage credentials and access</Link>
    </section>
    <div className="developer-card-grid">{tools.map(([title, description, segment]) => (
      <article className="developer-card" key={segment}><h2>{title}</h2><p className="developer-muted">{description}</p><Link href={`/developers/${segment}`}>Open {title.toLowerCase()}</Link></article>
    ))}</div>
  </main>;
}
