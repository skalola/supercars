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
          <h1>From a vehicle problem to the right part<span>.</span></h1>
          <p>
            Investigate the issue, verify fitment, and build a quote from the vehicle’s history.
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
            <h2>Same VIN. Different brakes. Which pads fit?</h2>
            <AdaptiveStudy before={before.result.status} after={after.result.status} />
          </section>

          <section id="brain" className="show-section editorial-chapter">
            <h2>What the agent checks before it answers</h2>
            <IntelligenceLayers />
            <p className="source-note">
              Advanced engineering tool selection is under pilot evaluation.
            </p>
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>What a confirmed match unlocks</h2>
            <ApplicationsStudy />
          </section>

          <section id="playground" className="show-section editorial-chapter">
            <h2>Run the inquiry yourself</h2>
            <p>
              Try the recorded inquiry without an account. Sign in to edit it and run it live.
            </p>
            <EmbeddedPlayground />
            <div className="pilot-tiers">
              <h3>Start your enterprise pilot</h3>
              <div className="show-actions">
                <Link className="show-primary" href="/developers/plans">Compare plans and sign up →</Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
