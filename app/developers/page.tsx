import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { IntelligenceLayers } from "@/components/developers/showcase/IntelligenceLayers";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { AdaptiveStudy, ApplicationsStudy } from "@/components/developers/showcase/VehicleStudies";
import { brakeWalkthroughFields, componentStudy } from "@/components/developers/showcase/vehicle-lab";
import { EnterprisePlans } from "./EnterprisePlans";

export default async function DeveloperLandingPage({ searchParams }: { searchParams: Promise<{ plan?: string | string[] }> }) {
  const { plan } = await searchParams;
  const [before] = componentStudy("Brake pads", false);
  const [after] = componentStudy("Brake pads", true);

  return (
    <main className="showcase editorial executive-pilot">
      <section id="overview" className="editorial-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>Vehicle intelligence for service, fitment, and quoting<span>.</span></h1>
          <p>
            SupercarDash uses VIN history and catalog evidence to help automakers, parts manufacturers, and retailers make decisions they can verify.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#adaptive">See a fitment decision ↓</a>
          </div>
        </div>
        <figure className="vehicle-hero">
          <Image
            src="/images/models/ferrari/458-italia/hero.jpg"
            width={900}
            height={900}
            loading="eager"
            sizes="(max-width:760px) 100vw, 46vw"
            alt="Ferrari 458 Italia on track"
          />
          <figcaption>2014 Ferrari 458 Italia <span>Walkthrough vehicle</span></figcaption>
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
          <p>Start with the sample inquiry, then open a pilot workspace to see how the agent fits your team’s process.</p>
          <div className="show-actions">
            <a className="show-primary" href="#enterprise-plans">Compare plans and sign up ↓</a>
            <a href="#pilot-demo">Try the sample inquiry ↓</a>
          </div>
        </div>
        <div id="pilot-demo" className="executive-pilot-demo">
          <EmbeddedPlayground />
        </div>
        <EnterprisePlans plan={plan} />
      </section>
    </main>
  );
}
