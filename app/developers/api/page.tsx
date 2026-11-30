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
    <div className="developer-card-grid">{tools.map(([title, description, segment]) => (
      <article className="developer-card" key={segment}><h2>{title}</h2><p className="developer-muted">{description}</p><Link href={`/developers/${segment}`}>Open {title.toLowerCase()}</Link></article>
    ))}</div>
  </main>;
}
