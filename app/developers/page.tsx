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
          <h1>From a vehicle problem to the right part<span>.</span></h1>
          <p>
            SupercarDash helps automotive teams investigate a symptom, verify which part fits,
            and carry the recommendation into a quote while keeping the vehicle’s history in view.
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
        </figure>
      </section>

      <div className="editorial-body">
        <ChapterNav />
        <div className="chapters">
          <section id="why" className="show-section editorial-chapter">
            <h2>Keep service history useful after every repair</h2>
            <p>
              A VIN gives teams a shared starting point. Attach inspections and installation records
              to that VIN so the next service or sales team can see what’s fitted today.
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
            <h2>Find the issue, verify fitment, and build the quote</h2>
            <p>
              Our adaptive brain uses a reasoning system to choose the next automotive tool and
              evaluate what the tool returns. It uses diagnostic checks to narrow the issue, VIN
              and service records to identify the installed equipment, and catalog rules to verify
              the match. When evidence is missing, it asks for the detail that can change the answer.
            </p>
            <AdaptiveStudy before={before.result.status} after={after.result.status} />
          </section>

          <section id="applications" className="show-section editorial-chapter">
            <h2>Turn vehicle context into service and sales decisions</h2>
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
            <details className="pilot-tiers">
              <summary>Planned agent tiers</summary>
              <dl className="pilot-benefits">
                <div><dt>Free</dt><dd>Start with a guided agent experience.</dd></div>
                <div><dt>Good</dt><dd>Handle everyday vehicle and parts questions.</dd></div>
                <div><dt>Better</dt><dd>Work through more complex cases with deeper reasoning.</dd></div>
                <div><dt>Best</dt><dd>Use the most capable agent in integrated workflows.</dd></div>
              </dl>
              <p>Paid tiers and token-metered API usage are planned.</p>
            </details>
          </section>
        </div>
      </div>
    </main>
  );
}
