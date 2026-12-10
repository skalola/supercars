import { apiConsoleHref } from "@/lib/developer-console-path";
import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import Link from "next/link";
import { redirect } from "next/navigation";
import examples from "@/examples/parts-pilot/fitment-preview.json";
import { auth } from "@/auth";
import { listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { getAiAllowance } from "@/lib/enterprise/recovery-agent-runs";
import { EnquiryAssistant } from "@/components/developers/EnquiryAssistant";
import { startPilot } from "./start-pilot";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ organizationId?: string; datasetRevisionId?: string; example?: string }> }) {
  const [session, query] = await Promise.all([auth(), searchParams]);
  const userId = session?.user?.id;
  if (!userId) redirect("/developers/playground?mode=api");

  const memberships = await listEnquiryWorkspaces(userId);
  if (!memberships.length) return <main className="developer-main">
    <DeveloperPageHeading eyebrow="Developer platform" title="Set up your inquiry workspace" description="Start with sample data or bring your own catalog." />
    <div className="developer-actions">
      <form action={startPilot}><button className="developer-primary" type="submit">Start demo</button></form>
      <Link href={apiConsoleHref("catalog")}>Test with company data</Link>
    </div>
  </main>;

  const sample = examples.find(item => item.id === query.example);
  const allowance = await getAiAllowance(userId);
  const organizations = memberships.map(({ organization }) => organization);
  const selected = organizations.find(({ id }) => id === query.organizationId) ?? organizations.find(({ auditEvents }) => auditEvents.length > 0);
  const revision = selected?.enquiryDatasetRevisions.find(({ id }) => id === query.datasetRevisionId);
  return <EnquiryAssistant sampleDraft={sample?.message} allowance={allowance} organizations={organizations}
    initialOrganizationId={selected?.id} initialDatasetId={revision?.id} />;
}
