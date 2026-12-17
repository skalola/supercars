import Link from "next/link";
import { ServiceShopPreview } from "@/components/developers/ServiceShopPreview";
import { ServiceShopDiagnosticPreview } from "@/components/developers/ServiceShopDiagnosticPreview";
import { ServiceShopRepairPreview } from "@/components/developers/ServiceShopRepairPreview";
import { enterprisePilotPath } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { DEVELOPER_WORKSPACE_OFFERS } from "@/modules/enterprise/domain/workspace-offers";

export default async function WorkflowsPage({ searchParams }: { searchParams: Promise<{ workflow?: string; preview?: string; scenario?: string; trim?: string }> }) {
  const { workflow, preview, scenario, trim } = await searchParams;
  const service = workflow === "service-shop";
  const repair = preview === "repair";
  const diagnosis = preview === "diagnosis";
  return <main className="developer-main developer-workflows">
    <header className="developer-heading">
      <h1>Developer workflows</h1>
      <p>Test SupercarDash in a parts or service workflow before connecting your company data.</p>
    </header>
    <nav className="developer-workflow-nav" aria-label="Developer workflows">
      <Link href="/developers/workflows" aria-current={!service ? "page" : undefined}>Parts Maker</Link>
      <Link href="/developers/workflows?workflow=service-shop" aria-current={service ? "page" : undefined}>Service Shop</Link>
    </nav>
    {service ? <>
      <nav aria-label="Service Shop previews" className="developer-workflow-nav">
        <Link href="/developers/workflows?workflow=service-shop" aria-current={!repair && !diagnosis ? "page" : undefined}>Service history</Link>
        <Link href="/developers/workflows?workflow=service-shop&preview=diagnosis" aria-current={diagnosis ? "page" : undefined}>Diagnostic checks</Link>
        <Link href="/developers/workflows?workflow=service-shop&preview=repair" aria-current={repair ? "page" : undefined}>Repair fitment</Link>
      </nav>
      {repair ? <ServiceShopRepairPreview scenario={scenario} trim={trim} />
        : diagnosis ? <ServiceShopDiagnosticPreview scenario={scenario} /> : <ServiceShopPreview scenario={scenario} />}
    </> : <section className="developer-card developer-workflow-card">
      <h2>Parts Maker sandbox</h2>
      <p>Test a parts inquiry, verify fitment and stock, or upload an authorized catalog revision for your company workspace.</p>
      <div className="developer-workflow-nav">
        <Link className="developer-primary" href="/developers/assistant">Open Parts Assistant</Link>
        <Link href="/developers/data">Catalog setup</Link>
        <Link href="/developers/api#parts-enquiries">Parts API guide</Link>
      </div>
    </section>}
    <section aria-labelledby="developer-plan-heading" className="developer-workflow-plans">
      <header>
        <h2 id="developer-plan-heading">B2B plans</h2>
        <p className="developer-muted">Sandbox pilots are free. The following production rates are proposed. Paid plans require a signed agreement and verified billing controls.</p>
      </header>
      <div className="developer-workflow-plan-grid">
        {DEVELOPER_WORKSPACE_OFFERS.map((offer) => <article className="developer-card" key={offer.id}>
          <h3>{offer.name}</h3>
          <p className="developer-muted">${offer.monthlyFeeUsd} USD / month + ${(offer.tokenRateCentsPerMillion / 100).toFixed(2)} per 1M tokens</p>
          <ul>{offer.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
          <Link href={enterprisePilotPath(offer, "/developers", service ? "service-platforms" : "parts-manufacturers")}>Select {offer.name}</Link>
        </article>)}
      </div>
    </section>
  </main>;
}
