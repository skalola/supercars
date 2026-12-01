import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { PartsBillingSummary } from "@/components/enterprise-billing/PartsBillingSummary";
import styles from "@/components/enterprise-billing/PartsBilling.module.css";
import { getPartsBillingMembership, getPartsBillingReport } from "@/lib/enterprise/parts-billing";
import { privateMetadata } from "@/lib/seo";
import { currentPartsBillingMonth, partsBillingMonth } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";

export const metadata = { ...privateMetadata, title: "Parts Inquiries billing" };

export default async function PartsBillingPage({ searchParams }: {
  searchParams: Promise<{ organizationId?: string | string[]; month?: string | string[] }>;
}) {
  const session = await auth();
  const filters = await searchParams;
  const { organizationId } = filters;
  if (!session?.user?.id || !organizationId) return (
    <main className={styles.workspace}>
      <header className={styles.heading}><h1>Parts Inquiries billing</h1><p>Select an organization in the developer console to view its usage.</p></header>
      <Link className={styles.button} href="/developers/console">Open developer console</Link>
    </main>
  );
  if (typeof organizationId !== "string" || organizationId.length > 120) notFound();
  const membership = await getPartsBillingMembership(session.user.id, organizationId);
  if (!membership) notFound();
  const month = partsBillingMonth(filters.month ?? currentPartsBillingMonth());
  const report = month ? await getPartsBillingReport(membership.organization.id, month) : null;
  const exportQuery = new URLSearchParams({ organizationId, month: month ?? "" });
  return (
    <main className={styles.workspace}>
      <header className={styles.heading}>
        <Link className={styles.link} href="/developers/console">Developer console</Link>
        <h1>Parts Inquiries billing</h1>
        <p>{membership.organization.name} · Shadow billing · No charges collected</p>
      </header>
      <div className={styles.filters}>
        <form className={styles.filters}>
          <input type="hidden" name="organizationId" value={organizationId} />
          <label>Billing month (UTC)<input type="month" name="month" defaultValue={month ?? currentPartsBillingMonth()} required /></label>
          <button className={styles.button}>Show usage</button>
        </form>
        {report && (report.statement || report.unsupportedRates) && (
          <a className={styles.button} href={`/api/account/parts-billing/export?${exportQuery}`}>Download CSV</a>
        )}
      </div>
      {!report && <p role="alert" className={styles.notice}>Choose a valid billing month.</p>}
      {report && <div className={styles.columns}><PartsBillingSummary report={report} /></div>}
    </main>
  );
}
