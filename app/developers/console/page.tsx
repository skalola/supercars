import { headers } from "next/headers";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";
import Link from "next/link";
import { auth } from "@/auth";
import { getDeveloperConsole } from "@/lib/enterprise/developer-console";
import { enquiryPilotSlug } from "@/lib/enterprise/parts-enquiries";
import { EnquiryPilotKey } from "@/components/developers/EnquiryPilotKey";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { SERVICE_SHOP_SANDBOX } from "@/modules/enterprise/domain/workspace-offers";

import { findSetupProfile, workspaceSetupPath } from "@/modules/enterprise/domain/workspace-setup";

export const dynamic = "force-dynamic";

export default async function DeveloperConsolePage({ searchParams }: { searchParams: Promise<{ workflow?: string }> }) {
  const [session, { workflow }] = await Promise.all([auth(), searchParams]);
  const userId = session?.user?.id;
  const serviceShop = workflow === "service-shop";
  const signIn = `${isDeveloperHostname((await headers()).get("host") ?? "") ? SITE_URL : ""}/login?${new URLSearchParams({returnTo: serviceShop ? "/developers/console?workflow=service-shop" : "/developers/console"})}`;
  if (!userId) return (
    <main className="developer-main"><section className="developer-heading"><p className="developer-kicker">Developer console</p><h1>Sign in to view your organization.</h1><p>Developer access uses the same secure SupercarDash account and shared subdomain session.</p><a className="developer-primary" href={signIn}>Sign in on SupercarDash</a></section></main>
  );
  const memberships = await getDeveloperConsole(userId);
  const shopSlug = enquiryPilotSlug(userId, "service-platforms");
  const legacyShop = !memberships.some(({ organization }) => organization.slug === shopSlug) &&
    memberships.some(({ organization }) => organization.slug === enquiryPilotSlug(userId) && !organization.pilotProfile);
  const personalSlug = serviceShop && !legacyShop ? shopSlug : enquiryPilotSlug(userId);
  const hasPersonalWorkspace = memberships.some(({ organization }) => organization.slug === personalSlug);
  const now = new Date();
  if (memberships.length === 0 && !serviceShop) return (
    <main className="developer-main"><section className="developer-heading"><p className="developer-kicker">Developer console</p><h1>No developer organization is assigned yet.</h1><p>Your consumer Garage remains separate. An organization administrator must add this account before keys or usage become visible.</p><Link href="/developers/docs">Explore the API documentation</Link></section></main>
  );
  return (
    <main className="developer-main">
      <section className="developer-heading"><p className="developer-kicker">Developer console</p><h1>Organizations, credentials, and bounded usage.</h1><p>Secret material is never displayed after credential creation.</p></section>
      {serviceShop && !hasPersonalWorkspace && <EnquiryPilotKey workflow="service" initiallyActive={false} />}
      <nav className="developer-workflow-nav" aria-label="Organization tools"><Link href="/developers/data">Catalog data</Link><Link href="/developers/results">Results</Link><Link href="/developers/integrations">Integrations</Link><Link href="/developers/api">API tools</Link></nav>
      {memberships.map(({ role, organization }) => (
        <section className="developer-console" key={organization.id}>
          <header><div><p className="developer-kicker">{organization.partnerType}</p><h2>{organization.name}</h2></div><span>{role}</span></header>
          {organization.pilotPlanId && <p>Free sandbox · {findAgentPilotPlan(organization.pilotPlanId)?.name} pilot</p>}
          {organization.slug === personalSlug && <EnquiryPilotKey
            key={serviceShop ? "service" : "parts"}
            workflow={serviceShop ? "service" : "parts"}
            initiallyActive={organization.credentials.some((credential) =>
              credential.name === (serviceShop ? SERVICE_SHOP_SANDBOX.credentialName : "Parts pilot test key") &&
              credential.environment === "test" && credential.status === "ACTIVE" && Boolean(credential.expiresAt && credential.expiresAt > now))}
          />}
          <div className="developer-actions"><Link href={workspaceSetupPath(organization.id, findSetupProfile(organization.pilotProfile))}>Set up workspace</Link>{(!organization.pilotProfile || organization.pilotProfile === "parts-retailers") && <Link href={`/developers/billing?${new URLSearchParams({ organizationId: organization.id })}`}>Parts Inquiries usage and billing</Link>}</div>
          <div className="developer-card-grid">
            <article className="developer-card"><h3>Credentials</h3>{organization.credentials.length ? organization.credentials.map((credential) => <div className="developer-row" key={credential.id}><span><strong>{credential.name}</strong><small>{credential.environment} · …{credential.keyId.slice(-4)}</small></span><em>{credential.status}</em></div>) : <p className="developer-muted">No credentials provisioned.</p>}</article>
            <article className="developer-card"><h3>Entitlements & quotas</h3>{organization.entitlements.map((entitlement) => { const quota = organization.quotaPolicies.find((item) => item.operation === entitlement.operation && item.environment === entitlement.environment); return <div className="developer-row" key={`${entitlement.environment}:${entitlement.operation}`}><span><strong>{entitlement.operation}</strong><small>{entitlement.environment}</small></span><em>{quota ? `${quota.requestLimit} / ${quota.windowSeconds}s` : "No quota"}</em></div>; })}</article>
            <article className="developer-card"><h3>Recent usage windows</h3>{organization.usageBuckets.length ? organization.usageBuckets.map((bucket) => <div className="developer-row" key={`${bucket.environment}:${bucket.operation}:${bucket.bucketStart.toISOString()}`}><span><strong>{bucket.operation}</strong><small>{bucket.bucketStart.toLocaleString()}</small></span><em>{bucket.requestCount} requests</em></div>) : <p className="developer-muted">No metered requests yet.</p>}</article>
            <article className="developer-card"><h3>Enterprise billing</h3>{organization.billingSubscriptions.length ? organization.billingSubscriptions.map((subscription) => <div className="developer-row" key={subscription.id}><span><strong>{subscription.planCode}</strong><small>{subscription.environment} · overage {subscription.overageMode.toLowerCase()}{subscription.currentPeriodEnd ? ` · through ${subscription.currentPeriodEnd.toLocaleDateString()}` : ""}</small></span><em>{subscription.cancelAtPeriodEnd ? "CANCELING" : subscription.status}</em></div>) : <p className="developer-muted">No enterprise subscription. Consumer payments remain separate.</p>}</article>
          </div>
        </section>
      ))}
      <div className="developer-workflow-nav">
        <Link href="/developers/console" aria-current={!serviceShop ? "page" : undefined}>Parts test key</Link>
        <Link href="/developers/console?workflow=service-shop" aria-current={serviceShop ? "page" : undefined}>Service Shop test key</Link>
      </div>
    </main>
  );
}
