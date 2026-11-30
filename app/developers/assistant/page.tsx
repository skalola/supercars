import Link from "next/link";
import { auth } from "@/auth";
import { listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { getAiAllowance } from "@/lib/enterprise/recovery-agent-runs";
import { EnquiryAssistant } from "@/components/developers/EnquiryAssistant";
import { startPilot } from "./start-pilot";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ organizationId?: string; datasetRevisionId?: string }> }) {
  const session = await auth();
  const memberships = session?.user?.id ? await listEnquiryWorkspaces(session.user.id) : [];
  if (memberships.length && session?.user?.id) {
    const [query, allowance] = await Promise.all([searchParams, getAiAllowance(session.user.id)]);
    const organizations = memberships.map(({ organization }) => organization);
    const selected = organizations.find(({ id }) => id === query.organizationId);
    const revision = selected?.enquiryDatasetRevisions.find(({ id }) => id === query.datasetRevisionId);
    return <EnquiryAssistant allowance={allowance} organizations={organizations} initialOrganizationId={selected?.id} initialDatasetId={revision?.id} />;
  }
  return (
    <main className="developer-main">
      <section className="developer-heading">
        <h1>Parts Assistant</h1>
        <p>Ask about a part and review the fitment and inventory evidence.</p>
      </section>
      <section className="developer-card">
          <p>{session?.user ? "An active developer organization is required to run an enquiry." : "Sign in to use your private workspace."}</p>
          <div className="developer-actions">
            {!session?.user && <a className="developer-primary" href="https://supercardash.com/login">Sign in</a>}
            {session?.user?.id && <form action={startPilot}><button className="developer-primary" type="submit">Start pilot</button></form>}
            <Link href="/developers#demand-recovery-demo">See sample walkthrough</Link>
          </div>
      </section>
    </main>
  );
}
