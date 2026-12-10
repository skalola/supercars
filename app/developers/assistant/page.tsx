import { PlaygroundTabs } from "@/components/developers/PlaygroundTabs";
import Link from "next/link";
import examples from "@/examples/parts-pilot/fitment-preview.json";
import { PlaygroundProfiles } from "@/components/developers/showcase/PlaygroundProfiles";
import { auth } from "@/auth";
import { loginHref } from "@/lib/auth/return-to";
import { listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { getAiAllowance } from "@/lib/enterprise/recovery-agent-runs";
import { EnquiryAssistant } from "@/components/developers/EnquiryAssistant";
import { automotiveDemoPrompts, automotiveDemoRecords } from "@/modules/demand-recovery/domain/automotive-demo";
import { inspectPartsDataset } from "@/modules/demand-recovery/domain/assistant-inspection";
import { startPilot } from "./start-pilot";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ organizationId?: string; datasetRevisionId?: string; example?: string }> }) {
  const [session, query] = await Promise.all([auth(), searchParams]);
  const sample = examples.find(item => item.id === query.example);
  const returnPath = sample ? `/developers/assistant?example=${sample.id}` : "/developers/assistant";
  const memberships = session?.user?.id ? await listEnquiryWorkspaces(session.user.id) : [];
  if (memberships.length && session?.user?.id) {
    const allowance = await getAiAllowance(session.user.id);
    const organizations = memberships.map(({ organization }) => organization);
    const selected = organizations.find(({ id }) => id === query.organizationId) ?? organizations.find(({ auditEvents }) => auditEvents.length > 0);
    const revision = selected?.enquiryDatasetRevisions.find(({ id }) => id === query.datasetRevisionId);
    return <div className="developer-sandbox-workspace">
      <PlaygroundTabs active="sandbox" />
      <EnquiryAssistant sampleDraft={sample?.message} allowance={allowance} organizations={organizations} initialOrganizationId={selected?.id} initialDatasetId={revision?.id} />
    </div>;
  }
  const now = new Date();
  const example = inspectPartsDataset({
    task: "CHECK_STOCK", productReference: "DEMO-488-FILTER", records: automotiveDemoRecords(now), requestedQuantity: 4, now,
  });
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <p className="developer-kicker">Enterprise playground · Parts retailer</p>
        <h1>Try a parts inquiry</h1>
        <p>Ask about a part, check stock, or add an equipment detail to a fitment inquiry. Sign in to keep the conversation in your workspace.</p>
        <PlaygroundTabs active="sandbox" />
      </section>
      <details className="developer-card" open>
        <summary>{sample?.message ?? automotiveDemoPrompts[4]}</summary>
        <p><strong>Walkthrough · Synthetic data</strong></p>
        <p>{sample?.response.summary ?? example.summary}</p>
      </details>
      <div className="developer-actions">
        {!session?.user && <a className="developer-primary" href={loginHref(returnPath)}>Sign in to run an inquiry</a>}
        {session?.user?.id && <form action={startPilot}><button className="developer-primary" type="submit">Start demo</button></form>}
        <Link href="/developers/data">Test with company data</Link>
      </div>
      <PlaygroundProfiles />
    </main>
  );
}
