import Link from "next/link";
import { auth } from "@/auth";
import { listEnquiryWorkspaces } from "@/lib/enterprise/parts-enquiries";
import { DatasetIntake } from "@/components/developers/DatasetIntake";

export default async function DataPage() {
  const session = await auth();
  const memberships = session?.user?.id ? await listEnquiryWorkspaces(session.user.id) : [];
  return <main className="developer-main">
    <section className="developer-heading"><h1>Data</h1><p>Review dataset revisions available to the Parts Assistant.</p></section>
    {memberships.map(({ organization }) => <section className="developer-card" key={organization.id}>
      <h2>{organization.name}</h2>
      {organization.enquiryDatasetRevisions.length ? <ul>{organization.enquiryDatasetRevisions.map((revision) => <li key={revision.id}>{revision.name} · {revision.classification === "SAMPLE" ? "Sample data" : "Private data"}</li>)}</ul> : <p>No saved revisions.</p>}
      <DatasetIntake organizationId={organization.id} />
    </section>)}
    <div className="developer-actions"><Link href="/developers/assistant">Open Assistant</Link><Link href="/developers/integrations">Validate partner data</Link></div>
  </main>;
}
