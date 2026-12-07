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
          <h1>Automotive AI for the life of the vehicle<span>.</span></h1>
          <p>
            SupercarDash is an agent for automakers, parts manufacturers and retailers. It
            uses the vehicle’s history to guide service, fitment and quoting decisions.
          </p>
          <div className="show-actions">
            <a className="show-primary" href="#why">See how it works ↓</a>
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
          <section id="why" className="show-section editorial-chapter">
            <h2>Why the vehicle’s history matters</h2>
            <p>
              A parts counter needs to quote brake pads for a 458 Italia. The VIN identifies the
              car. A later work order can establish which brake package is installed today.
            </p>
            <ol className="pilot-timeline" aria-label="Sample vehicle history">
              <li>
                <strong>Factory record</strong>
                <span>2014 Ferrari 458 Italia</span>
                <p>Vehicle identified. Current brakes unconfirmed.</p>
              </li>
              <li>
                <strong>Later work order</strong>
                <span>Brake package A installed</span>
                <p>New evidence attached to the same VIN.</p>
              </li>
            </ol>
          </section>

          <section id="adaptive" className="show-section editorial-chapter">
            <h2>How the adaptive brain works</h2>
            <p>
              The brain combines vehicle records with automotive tools. It identifies the
              vehicle, checks the catalog against the equipment it can verify, and asks for a
              missing detail when that detail determines the answer. Add the work order to see
              how it updates the decision.
            </p>
            <AdaptiveStudy before={before.result.status} after={after.result.status} />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>What your team can do with it</h2>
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
