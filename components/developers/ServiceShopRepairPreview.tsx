import Link from "next/link";
import { evaluateServiceShopRepairDemo, SERVICE_SHOP_DEMO_TRIMS, SERVICE_SHOP_REPAIR_CASES } from "@/modules/intelligence-orchestration/application/service-shop-repair-demo";
import type { FitmentStatus } from "@/modules/demand-recovery/domain/parts-fitment";

const fitmentLabel: Record<FitmentStatus, string> = {
  SUPPORTED: "Compatible",
  CONDITIONAL: "Conditional fitment",
  UNKNOWN: "Fitment unverified",
  INCOMPATIBLE: "Incompatible",
  CONFLICTING: "Conflicting evidence",
};

const confirmedDemo = "/developers/workflows?workflow=service-shop&preview=repair&scenario=confirmed";

export function ServiceShopRepairPreview({ scenario, trim }: { scenario?: string; trim?: string }) {
  const { scenario: activeCase, vehicleLabel, vehicleVariant, shopRepairOrder, result } = evaluateServiceShopRepairDemo(scenario, trim);
  return <section className="developer-card developer-workflow-card" aria-labelledby="repair-preview">
    <header>
      <h2 id="repair-preview">Repair fitment sandbox</h2>
      <p className="developer-muted">Try a sample repair order and see how documented findings change the parts result. Vehicle and catalog records are fictional.</p>
    </header>
    <nav className="developer-workflow-nav" aria-label="Sample repair cases">
      {SERVICE_SHOP_REPAIR_CASES.map(({ id, label }) => <Link key={id} aria-current={activeCase === id ? "page" : undefined}
        href={`/developers/workflows?workflow=service-shop&preview=repair&scenario=${id}#repair-preview`}>{label}</Link>)}
    </nav>
    <dl className="developer-workflow-facts">
      <div><dt>Vehicle</dt><dd>{vehicleLabel}</dd></div>
      <div><dt>Reported code</dt><dd>P0420</dd></div>
      <div><dt>Repair order</dt><dd>{shopRepairOrder ?? "Awaiting documented finding"}</dd></div>
    </dl>
    {result.status === "EVALUATED" ? <>
      <div className="developer-workflow-result">
        <h3>Catalyst replacement documented</h3>
        <p>The shop recorded a failed monitor after checking the relevant engine, exhaust, and sensor inputs.</p>
      </div>
      <div className="developer-workflow-trim">
        <p className="developer-muted">Vehicle trim</p>
        <nav className="developer-workflow-nav" aria-label="Sample vehicle trim">
          <Link href={`${confirmedDemo}#repair-preview`} aria-current={!vehicleVariant ? "page" : undefined}>Unknown</Link>
          {SERVICE_SHOP_DEMO_TRIMS.map((option) => <Link key={option}
            href={`${confirmedDemo}&trim=${option}#repair-preview`}
            aria-current={vehicleVariant === option ? "page" : undefined}>{option}</Link>)}
        </nav>
      </div>
      <ul aria-label="Sample part fitment" className="developer-workflow-fitment">
        {result.products.map(({ reference, fitment }) => <li key={reference}>
          <h4>{reference}</h4>
          <p>{fitmentLabel[fitment.status]}</p>
          {fitment.conditions.length > 0 && <p className="developer-muted">Confirm vehicle trim.</p>}
        </li>)}
      </ul>
    </> : <div className="developer-workflow-result">
      <h3>Diagnostic finding needed</h3>
      <p>The code reports a catalyst-monitor result. Document the confirmed repair before evaluating compatible parts.</p>
    </div>}
  </section>;
}
