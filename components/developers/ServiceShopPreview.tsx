import { apiConsoleHref } from "@/lib/developer-console-path";
import Link from "next/link";
import { evaluateServiceShopDemo, SERVICE_SHOP_CASES } from "@/modules/intelligence-orchestration/application/service-shop-demo";

export async function ServiceShopPreview({ scenario }: { scenario: string | undefined }) {
  const preview = await evaluateServiceShopDemo(scenario);
  const recommendation = preview.evaluation.recommendations[0];
  return <section className="developer-card developer-workflow-card" aria-labelledby="service-preview">
    <header>
      <h2 id="service-preview">Service Shop sandbox</h2>
      <p className="developer-muted">Compare outcomes with and without a recorded service. The intervals below are synthetic.</p>
    </header>
    <nav aria-label="Sample service cases" className="developer-workflow-nav">
      {SERVICE_SHOP_CASES.map(({ id, label }) => (
        <Link key={id} aria-current={preview.id === id ? "page" : undefined}
          href={`/developers/workflows?workflow=service-shop&scenario=${id}#service-preview`}>{label}</Link>
      ))}
    </nav>
    <dl className="developer-workflow-facts">
      <div><dt>Vehicle</dt><dd>{preview.label}</dd></div>
      <div><dt>Odometer</dt><dd>{preview.mileage.toLocaleString("en-US")} miles</dd></div>
      <div><dt>Last service</dt><dd>{preview.lastServiceMiles === null ? "Unknown" : `${preview.lastServiceMiles.toLocaleString("en-US")} miles`}</dd></div>
    </dl>
    {recommendation && <div className="developer-workflow-result">
      <h3>{recommendation.status === "ACTIONABLE" ? "Synthetic inspection due" : "Service history needed"}</h3>
      <p>{recommendation.explanation}</p>
    </div>}
    <div className="developer-workflow-nav">
      <Link className="developer-primary" href={apiConsoleHref("service")}>Get a test key</Link>
      <Link href={`${apiConsoleHref("tools")}#service-shop`}>Service API guide</Link>
    </div>
  </section>;
}
