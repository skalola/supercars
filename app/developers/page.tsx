import Link from "next/link";
import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { IntelligenceLayers } from "@/components/developers/showcase/IntelligenceLayers";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { AdaptiveStudy, ApplicationsStudy } from "@/components/developers/showcase/VehicleStudies";
import { brakeWalkthroughFields, componentStudy } from "@/components/developers/showcase/vehicle-lab";

export default function DeveloperLandingPage() {
  const [before] = componentStudy("Brake pads", false);
  const [after] = componentStudy("Brake pads", true);

  return (
    <main className="showcase editorial executive-pilot">
      <section id="overview" className="editorial-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>Turn vehicle history into better service and parts decisions<span>.</span></h1>
          <p>
            Give automakers, parts manufacturers, and retailers a shared way to verify what fits and act on the evidence.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#adaptive">Walk through a case ↓</a>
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
              references={after.result.evidence}
            />
          </section>

          <section id="brain" className="show-section editorial-chapter">
            <h2>Adaptive reasoning</h2>
            <IntelligenceLayers />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>Applications</h2>
            <p>Explore how one VIN record supports different teams and workflows.</p>
            <ApplicationsStudy />
            <div className="show-actions">
              <Link href="/developers/docs">Explore the integration API →</Link>
            </div>
          </section>
        </div>
      </div>

      <section id="playground" className="show-section executive-pilot-cta">
        <div className="executive-pilot-invitation">
          <h2>Enterprise pilot</h2>
          <p>Start with the sample inquiry, then open a pilot workspace to see how the agent fits your team’s process.</p>
          <div className="show-actions">
            <Link className="show-primary" href="/developers/plans">Compare plans and sign up →</Link>
            <a href="#pilot-demo">Try the sample inquiry ↓</a>
          </div>
        </div>
        <div id="pilot-demo" className="executive-pilot-demo">
          <EmbeddedPlayground />
        </div>
      </section>
    </main>
  );
}
