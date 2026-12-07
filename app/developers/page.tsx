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

          <section id="brain" className="show-section editorial-chapter">
            <h2>How the adaptive automotive brain works</h2>
            <p>
              The brain combines a reasoning planner with tools built for automotive work. The
              planner uses the evidence available to decide what to check next. Each tool runs
              its own calculation or rule check against the supplied inputs.
            </p>
            <ol className="pilot-brain-steps">
              <li>
                <h3>Build the vehicle context</h3>
                <p>Combine the VIN and documented equipment with symptoms, fault codes and measured readings.</p>
              </li>
              <li>
                <h3>Choose and run a check</h3>
                <p>Use a diagnostic procedure, calculate voltage drop, compare a pressure reading with a target, or check a catalog fitment rule.</p>
              </li>
              <li className="pilot-brain-outcome">
                <h3>Update the decision</h3>
                <p>Reassess when a new reading or record arrives. Return a supported result or ask for the missing detail that could change it.</p>
              </li>
            </ol>
            <figure className="pilot-knowledge-graph">
              <figcaption>
                <h3>How the knowledge graph guides a diagnosis</h3>
                <p>Related symptoms can point to different causes. The graph connects each possibility to a check that can help distinguish it.</p>
              </figcaption>
              <div className="pilot-graph-node">
                <small>Reported symptom</small>
                <strong>Engine cranks slowly</strong>
              </div>
              <ul className="pilot-graph-branches" aria-label="Possible causes and their linked checks">
                <li>
                  <div className="pilot-graph-node">
                    <small>Possible cause</small>
                    <strong>Low battery output</strong>
                  </div>
                  <span className="pilot-graph-edge">↓ Check</span>
                  <div className="pilot-graph-node">Measure battery voltage during cranking</div>
                </li>
                <li>
                  <div className="pilot-graph-node">
                    <small>Possible cause</small>
                    <strong>Resistance in the starter circuit</strong>
                  </div>
                  <span className="pilot-graph-edge">↓ Check</span>
                  <div className="pilot-graph-node">Measure voltage drop across the starter circuit</div>
                </li>
              </ul>
              <p className="pilot-graph-result">
                The reasoning planner uses the reported readings and test conditions to reassess which cause the evidence supports.
              </p>
            </figure>
            <p className="source-note">
              Advanced engineering tool selection is under pilot evaluation. Tool availability varies by workflow.
            </p>
          </section>

          <section id="adaptive" className="show-section editorial-chapter">
            <h2>Find the issue, verify fitment, and build the quote</h2>
            <p>
              Follow a brake inquiry to see how an inspection narrows the issue, a work order
              changes the fitment decision, and a supported part moves into a draft cart.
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
