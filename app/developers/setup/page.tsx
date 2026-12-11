import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { EnquiryPilotKey } from "@/components/developers/EnquiryPilotKey";
import { isDeveloperHostname } from "@/lib/developer-host";
import { enquiryPilotSlug } from "@/lib/enterprise/parts-enquiries";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/seo";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { WorkspaceSetupForm } from "./WorkspaceSetupForm";
import { SERVICE_SHOP_SANDBOX } from "@/modules/enterprise/domain/workspace-offers";
import { findSetupProfile, workspaceSetupPath, workspaceSetupProfiles } from "@/modules/enterprise/domain/workspace-setup";

type Props = { searchParams: Promise<{ organizationId?: string; partner?: string; plan?: string }> };

export default async function DeveloperSetupPage({ searchParams }: Props) {
  const [session, query, requestHeaders] = await Promise.all([auth(), searchParams, headers()]);
  const loginOrigin = isDeveloperHostname(requestHeaders.get("host") ?? "") ? SITE_URL : "";
  const userId = session?.user?.id;
  const plan = findAgentPilotPlan(query.plan);
  if (!query.organizationId && plan) {
    const login = `${loginOrigin}/login?${new URLSearchParams({ returnTo: `/developers/setup?plan=${plan.id}` })}`;
    return <main className="developer-main">
      <header className="developer-heading">
        <h1>Set up your workspace</h1>
        <p>Choose your client type to get setup instructions for the {plan.name} pilot.</p>
      </header>
      <section className="developer-card">
        {userId ? <WorkspaceSetupForm plan={plan.id} /> : <Link className="developer-primary" href={login}>Sign in to continue</Link>}
      </section>
    </main>;
  }
  if (typeof query.organizationId !== "string" || !query.organizationId) notFound();
  const profileId = findSetupProfile(query.partner) ?? "parts-retailers";
  const profile = workspaceSetupProfiles[profileId];
  if (!userId) {
    const login = `${loginOrigin}/login?${new URLSearchParams({ returnTo: workspaceSetupPath(query.organizationId, profileId) })}`;
    return <main className="developer-main">
      <section className="developer-heading">
        <h1>Sign in to set up your workspace</h1>
        <Link className="developer-primary" href={login}>Sign in</Link>
      </section>
    </main>;
  }

  const pilotKeyName = profile.key === "service" ? SERVICE_SHOP_SANDBOX.credentialName : "Parts pilot test key";
  const now = new Date();
  const member = await prisma.enterpriseOrganizationMembership.findFirst({
    where: { userId, organizationId: query.organizationId, status: "ACTIVE", organization: { status: "ACTIVE" } },
    select: { organization: { select: {
      id: true, name: true, slug: true, credentials: {
        where: {
          environment: "test", status: "ACTIVE", scopes: { has: profile.scope },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        select: { name: true, expiresAt: true },
      },
    } } },
  });
  if (!member) notFound();
  const { organization } = member;
  const pilotGuide = organization.slug === enquiryPilotSlug(userId) ? profile.key : null;
  const pilotKeyActive = organization.credentials.some(key => key.name === pilotKeyName && key.expiresAt !== null);
  const consoleHref = profile.key === "service" ? "/developers/console?workflow=service-shop" : "/developers/console";

  const testHref = profileId === "parts-retailers"
    ? `/developers/assistant?${new URLSearchParams({ organizationId: organization.id })}` : profile.testHref;

  return (
    <main className="developer-main">
      <header className="developer-heading">
        <p className="developer-kicker">{organization.name}</p>
        <h1>Set up your workspace</h1>
        <p>Choose a guide for your team, then test the connection with sample data.</p>
      </header>
      <nav className="developer-workflow-nav" aria-label="Setup guides">
        {Object.entries(workspaceSetupProfiles).map(([id, guide]) => (
          <Link key={id} href={workspaceSetupPath(organization.id, findSetupProfile(id))}
            aria-current={id === profileId ? "page" : undefined}>{guide.label}</Link>
        ))}
      </nav>
      <div className="developer-card-grid">
        <section className="developer-card" aria-labelledby="setup-embed">
          <h2 id="setup-embed">Embed SupercarDash</h2>
          <p>The iframe is available in the local reference sandbox. Hosted embed activation requires an approved site origin and an embed session.</p>
          <ol>
            <li>From a SupercarDash reference checkout, start the mock sites with <code>node --import tsx examples/client-sandbox/server.mjs</code>.</li>
            <li>Open the local directory and choose the separate-origin mock site for <strong>{profile.label}</strong>.</li>
            <li>Open its integration guide for the iframe snippet. Run a sample action inside the iframe to verify the connection.</li>
          </ol>
          <p>Keep test credentials on your server. To prepare a hosted integration, review your organization’s adapters.</p>
          <Link href="/developers/integrations">Open Integration Center</Link>
        </section>
        <section className="developer-card" aria-labelledby="setup-agent">
          <h2 id="setup-agent">Connect your agent</h2>
          <p className="developer-muted">
            {organization.credentials.length ? "A scoped test key is available for this guide." : "This workspace has no active test key for this guide."}
          </p>
          <ol>
            <li>Use a workspace test credential with <code>{profile.scope}</code>. Store it on your agent server.</li>
            <li>Call the documented SupercarDash API from your agent and start with synthetic data.</li>
            <li>{profile.firstTest}</li>
          </ol>
          <div className="developer-workflow-nav">
            <Link href={profile.apiHref}>Open API instructions</Link>
            <Link href={testHref}>Open sample workspace</Link>
            <Link href={consoleHref}>Manage workspace keys</Link>
          </div>
          <p>A client agent can call the API today. Outbound delegation to a hosted client agent is a separate sandbox capability.</p>
        </section>
      </div>
      {pilotGuide && <div className="developer-card-grid">
        <EnquiryPilotKey key={pilotGuide} workflow={pilotGuide} initiallyActive={pilotKeyActive} />
      </div>}
    </main>
  );
}
