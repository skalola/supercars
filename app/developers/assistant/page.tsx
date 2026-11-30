import Link from "next/link";
import { auth } from "@/auth";
import { listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { getAiAllowance } from "@/lib/enterprise/recovery-agent-runs";
import { EnquiryAssistant } from "@/components/developers/EnquiryAssistant";
import { automotiveDemoPrompts, automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { startPilot } from "./start-pilot";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ organizationId?: string; datasetRevisionId?: string }> }) {
  const session = await auth();
  const memberships = session?.user?.id ? await listEnquiryWorkspaces(session.user.id) : [];
  if (memberships.length && session?.user?.id) {
    const [query, allowance] = await Promise.all([searchParams, getAiAllowance(session.user.id)]);
    const organizations = memberships.map(({ organization }) => organization);
    const selected = organizations.find(({ id }) => id === query.organizationId) ?? organizations.find(({ auditEvents }) => auditEvents.length > 0);
    const revision = selected?.enquiryDatasetRevisions.find(({ id }) => id === query.datasetRevisionId);
    return <EnquiryAssistant allowance={allowance} organizations={organizations} initialOrganizationId={selected?.id} initialDatasetId={revision?.id} />;
  }
  const now = new Date();
  const example = inspectPartsDataset({
    task: "CHECK_STOCK", productReference: "DEMO-488-FILTER", records: automotiveDemoRecords(now), requestedQuantity: 4, now,
  });
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <h1>SupercarDash AI</h1>
        <p>Find parts, check fitment and stock, or identify a vehicle.</p>
      </section>
      <details className="developer-card">
        <summary>{automotiveDemoPrompts[4]}</summary>
        <p><strong>Walkthrough · Synthetic data</strong></p>
        <p>{example.summary}</p>
      </details>
      <div className="developer-actions">
        {!session?.user && <a className="developer-primary" href="https://supercardash.com/login?returnTo=%2Fdevelopers%2Fassistant">Sign in to run an inquiry</a>}
        {session?.user?.id && <form action={startPilot}><button className="developer-primary" type="submit">Start demo</button></form>}
        <Link href="/developers/data">Test with company data</Link>
      </div>
    </main>
  );
}
