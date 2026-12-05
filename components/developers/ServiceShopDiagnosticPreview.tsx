import Link from "next/link";
import { evaluateServiceShopDiagnosticDemo, SERVICE_SHOP_DIAGNOSTIC_CASES } from "@/modules/intelligence-orchestration/application/service-shop-diagnostic-demo";
import { mechanic100Sources } from "@/modules/mechanic-intelligence/domain/mechanic-100-sources";

export function ServiceShopDiagnosticPreview({ scenario }: { scenario?: string }) {
  const { scenario: active, nextCheck } = evaluateServiceShopDiagnosticDemo(scenario);
  const references = nextCheck?.sources.map((id) => mechanic100Sources[id]).filter(({ use }) => use === "PUBLIC_LINK_REFERENCE") ?? [];
  return <section className="developer-card developer-workflow-card" aria-labelledby="diagnostic-preview">
    <header>
      <h2 id="diagnostic-preview">Diagnostic check sandbox</h2>
      <p className="developer-muted">See how evidence changes the next check for a slow-cranking engine. The findings and test limits are fictional.</p>
    </header>
    <nav className="developer-workflow-nav" aria-label="Sample diagnostic cases">
      {SERVICE_SHOP_DIAGNOSTIC_CASES.map(({ id, label }) => <Link key={id} aria-current={active.id === id ? "page" : undefined}
        href={`/developers/workflows?workflow=service-shop&preview=diagnosis&scenario=${id}#diagnostic-preview`}>{label}</Link>)}
    </nav>
    <p>{active.detail}</p>
    {nextCheck && <div className="developer-workflow-result">
      <h3>Next check for the technician</h3>
      <p>{nextCheck.action}</p>
      <p className="developer-muted">{nextCheck.prerequisite}</p>
      <p className="developer-muted">{nextCheck.safety}</p>
      {references.length > 0 && <ul aria-label="Check references">
        {references.map(({ href, title }) => <li key={href}><a href={href}>{title}</a></li>)}
      </ul>}
    </div>}
  </section>;
}
