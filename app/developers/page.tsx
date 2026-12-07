import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { EmbeddedPlayground } from "@/components/developers/showcase/EmbeddedPlayground";
import { AdaptiveStudy, ApplicationsStudy } from "@/components/developers/showcase/VehicleStudies";
import { componentStudy } from "@/components/developers/showcase/vehicle-lab";

export default function DeveloperLandingPage() {
  const [before] = componentStudy("Brake pads", false);
  const [after] = componentStudy("Brake pads", true);

  return (
    <main className="showcase editorial executive-pilot">
      <section id="overview" className="editorial-hero">
        <div className="editorial-lead">
          <p className="show-tag">SupercarDash Intelligence</p>
          <h1>Better decisions for the vehicle as it is today<span>.</span></h1>
          <p>
            SupercarDash gives automakers, parts manufacturers and retailers an agent that uses
            the vehicle’s history to guide service, fitment and quoting decisions.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#adaptive">See how it works ↓</a>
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
        </figure>
      </section>

      <div className="editorial-body">
        <ChapterNav />
        <div className="chapters">
          <section id="adaptive" className="show-section editorial-chapter">
            <h2>The same VIN can need a different part.</h2>
            <p>
              A retailer needs to quote front brake pads for a Ferrari 458 Italia. The VIN
              identifies the car. A later work order shows that its brake package changed.
            </p>
            <p>
              SupercarDash’s adaptive intelligence connects that work order to the VIN and checks
              the installed brakes against the catalog. When evidence is missing, the agent can
              ask what’s installed. When new evidence arrives, it checks fitment again.
            </p>
            <AdaptiveStudy before={before.result.status} after={after.result.status} />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>Where it fits in your business</h2>
            <ApplicationsStudy />
          </section>

          <section id="playground" className="show-section editorial-chapter">
            <h2>Try the agent</h2>
            <p>
              Run the sample brake inquiry and see what the agent asks before recommending a
              part. The recorded demo opens without an account. Sign in to edit the inquiry and
              run it live in a sample workspace.
            </p>
            <EmbeddedPlayground />
          </section>
        </div>
      </div>
    </main>
  );
}
