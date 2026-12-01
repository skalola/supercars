import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { findPartsBillingOrganization, getPartsBillingReport } from "@/lib/enterprise/parts-billing";
import { PartsBillingEntries } from "@/components/enterprise-billing/PartsBillingEntries";
import { PartsBillingSummary } from "@/components/enterprise-billing/PartsBillingSummary";
import styles from "@/components/enterprise-billing/PartsBilling.module.css";
import { currentPartsBillingMonth, partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";
import { recordShadowWaiver } from "./actions";

export const metadata = { title: "Parts Inquiries billing admin" };

type Filters = {
  organization?: string; month?: string; runId?: string; view?: string; setup?: string; notice?: string;
};

export default async function AdminPartsBillingPage({ searchParams }: { searchParams: Promise<Filters> }) {
  await requireAdmin();
  const filters = await searchParams;
  const slug = typeof filters.organization === "string" ? filters.organization.trim().slice(0, 120) : "";
  const month = partsBillingMonth(filters.month ?? currentPartsBillingMonth());
  const runId = typeof filters.runId === "string" ? filters.runId.trim().slice(0, 120) : "";
  const exceptions = filters.view === "exceptions";
  const includeSetup = filters.setup === "1";
  const organization = slug && month ? await findPartsBillingOrganization(slug) : null;
  const report = organization && month
    ? await getPartsBillingReport(organization.id, month, { includeSetup, detail: { runId, exceptions } }) : null;
  const filtersQuery = new URLSearchParams({ organization: slug, month: month ?? "" });
  if (includeSetup) filtersQuery.set("setup", "1");
  if (runId) filtersQuery.set("runId", runId);

  return (
    <main className={styles.workspace}>
      <header className={styles.heading}>
        <h2>Parts Inquiries billing</h2>
        <p className={styles.muted}>Reconcile usage, review exceptions, and record shadow waivers.</p>
      </header>
      <form className={styles.filters}>
        <label>Organization slug<input name="organization" defaultValue={slug} maxLength={120} required /></label>
        <label>Billing month (UTC)<input type="month" name="month" defaultValue={month ?? currentPartsBillingMonth()} required /></label>
        <label>Run ID (optional)<input name="runId" defaultValue={runId} maxLength={120} /></label>
        <label className={styles.checkbox}><input type="checkbox" name="setup" value="1" defaultChecked={includeSetup} /> Include setup fee in draft</label>
        <button className={styles.button}>View statement</button>
      </form>
      {(!month || (slug && !organization)) && <p className={styles.notice} role="alert">{month ? "Organization unavailable." : "Choose a valid billing month."}</p>}
      {organization && month && report && (
        <>
          <p>{organization.name} · Shadow billing · No charges collected</p>
          <div className={styles.columns}><PartsBillingSummary report={report} /></div>
          <PartsBillingEntries
            entries={report.entries}
            title={exceptions ? "Recent exceptions" : "Recent settlements"}
            controls={<div className={styles.filters}>
              <Link className={styles.link} aria-current={!exceptions ? "page" : undefined} href={`?${filtersQuery}#settlements`}>All settlements</Link>
              <Link className={styles.link} aria-current={exceptions ? "page" : undefined} href={`?${filtersQuery}&view=exceptions#settlements`}>Exceptions</Link>
              {filters.notice === "recorded" && <span role="status">Shadow waiver recorded.</span>}
              {filters.notice === "failed" && <span className={styles.notice} role="alert">Waiver unavailable. Check the reason and current settlement status.</span>}
            </div>}
            renderWaiver={(id) => <form action={recordShadowWaiver.bind(null, organization, month, id)}>
              <label>Waiver reason<input name="reason" required maxLength={500} /></label>
              <button className={styles.button}>Waive this run</button>
            </form>}
          />
        </>
      )}
    </main>
  );
}
