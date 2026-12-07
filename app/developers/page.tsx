import Link from "next/link";
import Image from "next/image";
import { ChapterNav } from "@/components/developers/showcase/ChapterNav";
import { IntelligenceLayers } from "@/components/developers/showcase/IntelligenceLayers";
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
            <h2>The VIN identifies the car. The work order changes what fits.</h2>
            <AdaptiveStudy before={before.result.status} after={after.result.status} references={after.result.evidence} />
          </section>

          <section id="brain" className="show-section editorial-chapter">
            <h2>From vehicle records to an answer your team can verify</h2>
            <p>The planner connects source-backed knowledge, engineering calculations, and vehicle evidence. New findings can change its next check.</p>
            <IntelligenceLayers />
            <p className="source-note">
              Advanced engineering tool selection is under pilot evaluation.
            </p>
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>One vehicle record, three business decisions</h2>
            <p>Pick your workflow. Start with a bounded pilot, then use the API to bring supported decisions into the systems your team already uses.</p>
            <ApplicationsStudy />
          </section>
        </div>
      </div>

      <section id="playground" className="show-section executive-pilot-cta">
        <div className="executive-pilot-invitation">
          <h2>Put one of your workflows to the test</h2>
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
