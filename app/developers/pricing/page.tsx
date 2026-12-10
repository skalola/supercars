import { DeveloperPageHeading } from "@/components/developers/DeveloperPageHeading";
import type { Metadata } from "next";
import { loginHref } from "@/lib/auth/return-to";
import { Suspense } from "react";
import { auth } from "@/auth";
import { enterprisePilotPath, findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { IntelligencePackages } from "@/components/developers/commerce/IntelligencePackages";
import { startEnterpriseWorkspace } from "../plans/start-workspace";

type Search = Promise<{ plan?: string | string[] }>;
async function SandboxSignup({ searchParams, signedIn }: { searchParams: Search; signedIn: boolean }) {
  const { plan } = await searchParams;
  const selected = findAgentPilotPlan(plan);
  if (!selected) return null;
  const returnTo = enterprisePilotPath(selected);
  return (
    <div id="enterprise-signup" className="home-panel home-signup">
      <h3>Set up your sandbox</h3>
      <p>Get an isolated workspace for sample inquiries and parts inquiry test keys.</p>
      <div className="home-actions">
        {signedIn ? (
          <form action={startEnterpriseWorkspace}>
            <input type="hidden" name="plan" value={selected.id} />
            <button className="home-button home-primary" type="submit" data-cta="sandbox_open_workspace">Open my pilot workspace</button>
          </form>
        ) : (
          <>
            <a className="home-button home-primary" href={loginHref(returnTo, true)} data-cta="sandbox_register">Create an account</a>
            <a href={loginHref(returnTo)} data-cta="sandbox_sign_in">Sign in</a>
          </>
        )}
      </div>
    </div>
  );
}

export const metadata: Metadata = { title: { absolute: "Pricing | SupercarDash Developers" } };

export default async function DeveloperPricing({ searchParams }: { searchParams: Search }) {
  const signedIn = Boolean((await auth())?.user?.id);
  return <main className="developer-home unified-agent-home">
    <section id="pricing" className="home-band commerce-section" aria-labelledby="pricing-heading">
      <div className="developer-main">
        <span id="enterprise-plans" className="home-anchor" />
        <DeveloperPageHeading eyebrow="Developer platform" title="Pricing" titleId="pricing-heading"
          description="Compare plans for the assistant and developer workspace." />
        <IntelligencePackages />
        <Suspense><SandboxSignup searchParams={searchParams} signedIn={signedIn} /></Suspense>
      </div>
    </section>
  </main>;
}
