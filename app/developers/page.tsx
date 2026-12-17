import { headers } from "next/headers";
import { auth } from "@/auth";
import { isDeveloperHostname } from "@/lib/developer-host";
import { SITE_URL } from "@/lib/seo";
import { findSetupProfile } from "@/modules/enterprise/domain/workspace-setup";
import { findAgentPilotPlan } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
import { PilotAudience } from "@/components/developers/showcase/PilotAudience";
import { getLocalAgentScenario, LocalAgentRehearsal } from "@/components/agent-experience/LocalAgentRehearsal";
import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { IntelligenceLayers } from "@/components/developers/showcase/IntelligenceLayers";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { AdaptiveStudy, ApplicationsStudy, PilotOffer } from "@/components/developers/showcase/VehicleStudies";
import { brakeWalkthroughAlternative, brakeWalkthroughFields, componentStudy } from "@/components/developers/showcase/vehicle-lab";
import { EnterprisePlans } from "./EnterprisePlans";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ partner?: string | string[]; plan?: string | string[]; sample?: string | string[]; scenario?: string | string[] }> }) {
  const { plan, sample, scenario, partner } = await searchParams;
  const selected = findAgentPilotPlan(plan);
  const profile = findSetupProfile(partner);
  const developerHost = isDeveloperHostname((await headers()).get("host") ?? "");
  const session = selected ? await auth() : null;
  const rehearsal = await getLocalAgentScenario(scenario);
  const [before] = componentStudy("Brake pads", false);
  const [after] = componentStudy("Brake pads", true);
  const [vehicle, , brakePackage] = brakeWalkthroughFields;

  return (
    <main className="showcase editorial executive-pilot">
      <PilotAudience initial={profile} key={profile ?? "unselected"}>
      <section id="overview" className="editorial-hero pilot-proof-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>Adaptive automotive intelligence<span>.</span></h1>
          <p>
            Turn vehicle history into maintenance decisions, verified fitment, and parts sales.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#adaptive">See a fitment decision ↓</a>
          </div>
        </div>
        <figure className="hero-fitment-proof" aria-label="Sample fitment decision">
          <div className="hero-fitment-art">
            <Image src="/images/garage-home-hero.png" alt="" fill sizes="(max-width:650px) 100vw, 46vw" loading="eager" />
            <div className="hero-fitment-vehicle">
              <div><small>Sample fitment decision</small><strong>{vehicle.source}</strong></div>
            </div>
          </div>
          <dl>
            <div><dt>VIN only</dt><dd>{before.result.status === "SUPPORTED" ? "Fitment confirmed" : "Brake package unverified"}</dd></div>
            <div><dt>Work order F-01</dt><dd>{brakePackage.source}</dd></div>
          </dl>
          <figcaption>
            <strong>{after.result.status === "SUPPORTED" ? "✓ Fitment confirmed" : "Fitment unresolved"}</strong>
            <span>{after.reference}</span>
          </figcaption>
        </figure>
      </section>

      <div className="editorial-body">
        <ChapterNav />
        <div className="chapters">
          <section id="adaptive" className="show-section editorial-chapter">
            <h2>Fitment resolution</h2>
            <p>Change the service record to see when the same VIN supports a different decision.</p>
            <AdaptiveStudy
              before={before.result.status}
              after={after.result.status}
              alternative={brakeWalkthroughAlternative}
              partReference={after.reference}
              fields={brakeWalkthroughFields}
            />
          </section>

          <section id="brain" className="show-section editorial-chapter">
            <h2>Adaptive reasoning</h2>
            <p>The agent runs known checks directly and calls on model reasoning when the case needs it. Evidence determines what it can confirm.</p>
            <IntelligenceLayers />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>Applications</h2>
            <p>Trace how the same vehicle context becomes a different decision for each team.</p>
            <ApplicationsStudy />
          </section>
        </div>
      </div>

      <section id="playground" className="show-section executive-pilot-cta">
        <div className="executive-pilot-invitation">
          <h2>Enterprise pilot</h2>
          <p>Choose one workflow your team wants to validate.</p>
        </div>
        <PilotOffer />
        <div id="pilot-demo" className="executive-pilot-demo">
          {rehearsal ? <LocalAgentRehearsal src={rehearsal} /> : <EmbeddedPlayground sample={typeof sample === "string" ? sample : undefined} />}
        </div>
        <EnterprisePlans plan={selected?.id} signedIn={Boolean(session?.user?.id)} loginOrigin={developerHost ? SITE_URL : ""} />
      </section>
      </PilotAudience>
    </main>
  );
}
