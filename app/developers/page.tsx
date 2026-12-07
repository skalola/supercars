import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { IntelligenceLayers } from "@/components/developers/showcase/IntelligenceLayers";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { AdaptiveStudy, ApplicationsStudy, PilotOffer } from "@/components/developers/showcase/VehicleStudies";
import { brakeWalkthroughFields, componentStudy } from "@/components/developers/showcase/vehicle-lab";
import { EnterprisePlans } from "./EnterprisePlans";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const { plan } = await searchParams;
  const [before] = componentStudy("Brake pads", false);
  const [after] = componentStudy("Brake pads", true);
  const [vehicle, , brakePackage] = brakeWalkthroughFields;

  return (
    <main className="showcase editorial executive-pilot">
      <section id="overview" className="editorial-hero pilot-proof-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>Vehicle decisions you can verify<span>.</span></h1>
          <p>
            Use VIN history and catalog evidence for service, fitment, and quoting. Built for automakers, parts manufacturers, and retailers.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#adaptive">See a fitment decision ↓</a>
          </div>
        </div>
        <figure className="hero-fitment-proof" aria-label="Sample fitment decision">
          <div className="hero-fitment-vehicle">
            <div className="pilot-fitment-thumb">
              <Image src="/images/models/ferrari/458-italia/hero.jpg" alt="" fill sizes="115px" />
            </div>
            <div><small>Sample fitment decision</small><strong>{vehicle.source}</strong></div>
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
            <p>Compare the work order and catalog to see what confirms the right part.</p>
            <AdaptiveStudy
              before={before.result.status}
              after={after.result.status}
              partReference={after.reference}
              fields={brakeWalkthroughFields}
            />
          </section>

          <section id="brain" className="show-section editorial-chapter">
            <h2>Adaptive reasoning</h2>
            <p>Follow the tools the agent uses to check sources, calculate results, and revisit a decision.</p>
            <IntelligenceLayers />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>Applications</h2>
            <p>Choose your team to see what it can do with a lifetime VIN record.</p>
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
          <EmbeddedPlayground />
        </div>
        <EnterprisePlans plan={plan} />
      </section>
    </main>
  );
}
