import Link from "next/link";

export default function ResultsPage() {
  return <main className="developer-main">
    <section className="developer-heading"><h1>Results</h1><p>Review enquiry decisions and evaluate a pilot.</p></section>
    <div className="developer-card-grid">
      <article className="developer-card"><h2>Enquiry decisions</h2><Link href="/developers/assistant">Open saved conversations</Link></article>
      <article className="developer-card"><h2>Evaluation</h2><Link href="/developers/evaluate">Compare API results</Link></article>
      <article className="developer-card"><h2>Pilots</h2><Link href="/developers/pilots">Open pilot tools</Link></article>
    </div>
  </main>;
}
