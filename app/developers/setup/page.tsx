import { apiConsoleHref } from "@/lib/developer-console-path";
import { loginHref } from "@/lib/auth/return-to";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { EnquiryPilotKey } from "@/components/developers/EnquiryPilotKey";
import { isDeveloperHostname } from "@/lib/developer-host";
import { enquiryPilotSlug } from "@/lib/enterprise/parts-enquiries";
import { activeWorkspaceMembership } from "@/lib/enterprise/workspace-membership";
import { SITE_URL } from "@/lib/seo";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { AUTOMOTIVE_DEMO_SOURCE } from "@/modules/demand-recovery/domain/automotive-demo";
import { WorkspaceSetupForm } from "./WorkspaceSetupForm";
import { WORKSPACE_QUICKSTART_KEYS } from "@/modules/enterprise/domain/workspace-offers";
import { findSetupProfile, workspaceSetupPath, workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";

type Props = { searchParams: Promise<{ organizationId?: string; partner?: string; plan?: string }> };

export default async function DeveloperSetupPage({ searchParams }: Props) {
  const [session, query, requestHeaders] = await Promise.all([auth(), searchParams, headers()]);
  const loginOrigin = isDeveloperHostname(requestHeaders.get("host") ?? "") ? SITE_URL : "";
  const userId = session?.user?.id;
  const plan = findAgentPilotPlan(query.plan);
  const requestedProfile = findSetupProfile(query.partner);
  if (!query.organizationId && plan) {
    const setup = new URLSearchParams({ plan: plan.id });
    if (requestedProfile) setup.set("partner", requestedProfile);
    const returnTo = `/developers/setup?${setup}`;
    return <main className="developer-main">
      <header className="developer-heading">
        <h1>Set up your workspace</h1>
        <p>Choose your client type to get setup instructions for the {plan.name} pilot.</p>
      </header>
      <section className="developer-card">
        {userId ? <WorkspaceSetupForm plan={plan.id} partner={requestedProfile} /> : <>
          <Link className="developer-primary" href={loginOrigin + loginHref(returnTo, true)}>Create an account</Link>{" "}
          <Link href={loginOrigin + loginHref(returnTo)}>Sign in</Link>
        </>}
      </section>
    </main>;
  }
  if (typeof query.organizationId !== "string" || !query.organizationId) notFound();

  if (!userId) {
    const login = `${loginOrigin}/login?${new URLSearchParams({ returnTo: workspaceSetupPath(query.organizationId, requestedProfile) })}`;
    return <main className="developer-main">
      <section className="developer-heading">
        <h1>Sign in to set up your workspace</h1>
        <Link className="developer-primary" href={login}>Sign in</Link>
      </section>
    </main>;
  }

  const now = new Date();
  const member = await activeWorkspaceMembership(userId, query.organizationId, {
    organization: { select: {
      id: true, name: true, slug: true, pilotProfile: true, pilotPlanId: true, partnerType: true, credentials: {
        where: {
          environment: "test", status: "ACTIVE", createdById: userId,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { keyId: true, name: true, scopes: true, expiresAt: true, manufacturerSlugs: true },
      },
      enquiryDatasetRevisions: {
        where: { classification: "SAMPLE", sourceReference: AUTOMOTIVE_DEMO_SOURCE },
        orderBy: [{ importedAt: "desc" }, { id: "desc" }], take: 1, select: { id: true },
      },
    } },
  });
  if (!member) notFound();
  const { organization } = member;
  const pinned = findSetupProfile(organization.pilotProfile);
  const byType = Object.entries(workspaceSetupProfiles).find(([,p]) => p.partnerType === organization.partnerType);
  const profileId = pinned ?? findSetupProfile(byType?.[0]);
  if (!profileId) notFound();
  const profile = workspaceSetupProfiles[profileId];
  const selectedPlan = findAgentPilotPlan(organization.pilotPlanId);
  const pilotKeyName = profile.key === "parts" ? "Parts pilot test key" : WORKSPACE_QUICKSTART_KEYS[profile.key].credentialName;
  const pilotGuide = organization.slug === enquiryPilotSlug(userId, profileId) && profile.partnerType === organization.partnerType ? profile.key : null;
  const pilotKey = organization.credentials.find(key => key.name === pilotKeyName && key.scopes.length === 1 && key.scopes.includes(profile.scope) && key.expiresAt !== null);
  const datasetRevisionId = pilotGuide === "parts" && pilotKey?.manufacturerSlugs.includes("ferrari")
    ? organization.enquiryDatasetRevisions[0]?.id : undefined;
  const consoleHref = apiConsoleHref(profile.key === "service" ? "service" : "parts", { organizationId: organization.id, partner: profileId });

  const testHref = profileId === "parts-retailers"
    ? `/developers/assistant?${new URLSearchParams({ organizationId: organization.id })}` : profile.testHref;

  return (
    <main className="developer-main">
      <header className="developer-heading">
        <p className="developer-kicker">{organization.name}</p>
        <h1>Set up your workspace</h1>
        <p>{profile.label}{selectedPlan && <> · {selectedPlan.name} pilot · Free sandbox</>}</p>
        <p>{profile.firstTest}</p>
      </header>
      <nav className="developer-workflow-nav" aria-label="Setup guides">
        {Object.entries(workspaceSetupProfiles).map(([id, guide]) => (
          <Link key={id} href={profileId !== id ? `/developers/setup?plan=${selectedPlan?.id ?? "good"}&partner=${id}` : workspaceSetupPath(organization.id, findSetupProfile(id))}
            aria-current={id === profileId ? "page" : undefined}>{guide.label}</Link>
        ))}
      </nav>
      {pilotGuide && <section className="developer-guided-test" aria-labelledby="setup-api">
        <h2 id="setup-api">Test your API connection</h2>
        <p className="developer-muted">Create a sandbox key and run one request with sample data before connecting your site or agent.</p>
        <EnquiryPilotKey key={`${organization.id}:${pilotGuide}`} workflow={pilotGuide}
          initiallyActive={Boolean(pilotKey)} expectedKeyId={pilotKey?.keyId} datasetRevisionId={datasetRevisionId} guidedOrganizationId={organization.id} />
      </section>}
      <div className="developer-card-grid">
        <section className="developer-card" aria-labelledby="setup-embed">
          <h2 id="setup-embed">Embed SupercarDash</h2>
          <p>Try the widget on your client type’s separate-origin mock site. The sample uses synthetic records and sandbox credentials.</p>
          <p className="developer-muted">A hosted installation requires approval for your own site origin and a hosted embed session.</p>
          <Link href={apiConsoleHref("integrations", { organizationId: organization.id, partner: profileId })}>Open Integration Center</Link>
        </section>
        <section className="developer-card" aria-labelledby="setup-agent">
          <h2 id="setup-agent">Connect your agent</h2>
          <p className="developer-muted">
            {pilotGuide ? "Use the scoped test key from the API connection panel." : "Manage scoped test keys in the API console."}
          </p>
          <p>Keep the <code>{profile.scope}</code> key on your server. {pilotGuide ? <>Open <strong>Run from your server</strong> in the API test for the request and connection check.</> : <>Use the API instructions to run a request with your organization’s test key.</>}</p>
          <div className="developer-workflow-nav">
            <Link href={profile.apiHref}>Open API instructions</Link>
            <Link href={testHref}>Open sample workspace</Link>
            <Link href={consoleHref}>Manage workspace keys</Link>
          </div>
          <p>A client agent can call the API today. Outbound delegation to a hosted client agent is a separate sandbox capability.</p>
        </section>
      </div>
    </main>
  );
}
