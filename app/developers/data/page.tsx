import Link from "next/link";
import { auth } from "@/auth";
import { enquiryPilotSlug, listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { DatasetIntake } from "@/components/developers/DatasetIntake";
import { setCompanyCatalog } from "./activate-catalog";

export default async function DataPage({ searchParams }: { searchParams: Promise<{ catalog?: string }> }) {
  const session = await auth();
  const memberships = session?.user?.id ? await listEnquiryWorkspaces(session.user.id) : [];
  const query = await searchParams;
  return <main className={memberships.length ? "developer-assistant developer-setup" : "developer-main"}>
    {memberships.length > 0 && <aside aria-label="Setup navigation" className="assistant-sidebar">
      <Link className="assistant-brand" href="/developers">SupercarDash</Link>
      <Link className="assistant-new" href="/developers/assistant">Return to Assistant</Link>
      <nav className="assistant-links" aria-label="Workspace tools"><Link href="/developers/results">Results</Link><Link href="/developers/api">API</Link><Link href="/developers/console">Account & keys</Link></nav>
    </aside>}
    <div className={memberships.length ? "developer-setup-content" : undefined}>
    <section className="developer-heading"><h1>Data</h1><p>Review dataset revisions available to the Parts Assistant.</p></section>
    {query.catalog && <p role="alert">The catalog could not be activated. Ask a workspace administrator to approve it.</p>}
    {memberships.map(({ organization, role }) => <section className="developer-card" key={organization.id}>
      <h2>{organization.name}</h2>
      {organization.enquiryDatasetRevisions.length ? <ul>{organization.enquiryDatasetRevisions.map((revision) => <li key={revision.id}>{revision.name} · {revision.classification === "SAMPLE" ? "Sample data" : "Private data"}
        {organization.auditEvents[0]?.requestId === revision.id ? " · Company catalog" : revision.classification === "CUSTOMER" && (["OWNER", "ADMIN"].includes(role.toUpperCase()) || (session?.user?.id && organization.slug === enquiryPilotSlug(session.user.id))) && <form action={setCompanyCatalog}>
          <input type="hidden" name="organizationId" value={organization.id} /><input type="hidden" name="datasetRevisionId" value={revision.id} />
          <button type="submit" className="assistant-secondary">Use as company catalog</button>
        </form>}
      </li>)}</ul> : <p>No saved revisions.</p>}
      <DatasetIntake organizationId={organization.id} />
    </section>)}
    <div className="developer-actions"><Link href="/developers/assistant">Open Assistant</Link><Link href="/developers/integrations">Validate partner data</Link></div>
    </div>
  </main>;
}
