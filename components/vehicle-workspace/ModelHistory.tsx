import Link from "next/link";
import type { ModelFamilyHistoryItemView } from "@/modules/vehicle-workspace/presentation/contracts";

type SourceLink = { label: string; href: string | null };

export function ModelHistoryCard({ makeName, summary, description, source }: {
  makeName: string;
  summary?: string;
  description?: string;
  source?: SourceLink | null;
}) {
  return (
    <section className="vehicle-intelligence-card model-intelligence-history-card">
      <div className="vehicle-intelligence-card-heading">
        <span>History</span>
        <strong>{makeName}</strong>
      </div>
      <p>{summary || description}</p>
      {source ? <div className="model-intelligence-source-note">
        <span>History source</span>
        {source.href ? <Link href={source.href} target="_blank" rel="noreferrer">{source.label}</Link> : <strong>{source.label}</strong>}
      </div> : null}
    </section>
  );
}

export function ModelTechnicalSpecs({ specs, sources }: {
  specs: ReadonlyArray<{ label: string; value: string }>;
  sources: ReadonlyArray<SourceLink>;
}) {
  return (
    <section className="vehicle-intelligence-card model-intelligence-technical-card">
      <div className="vehicle-intelligence-card-heading">
        <span>Technical Specifications</span>
        <strong>Representative configuration</strong>
      </div>
      {specs.length > 0 ? <div className="vehicle-intelligence-spec-grid model-intelligence-technical-specs">
        {specs.map((spec) => <div key={spec.label}><span>{spec.label}</span><strong>{spec.value}</strong></div>)}
      </div> : <p>Verified technical specifications are still being assembled for this model.</p>}
      {sources.length > 0 ? <div className="model-intelligence-technical-sources">
        <span>Technical sources</span>
        <div>{sources.map((source) => source.href
          ? <Link key={`${source.label}:${source.href}`} href={source.href} target="_blank" rel="noreferrer">{source.label}</Link>
          : <strong key={source.label}>{source.label}</strong>)}</div>
      </div> : null}
    </section>
  );
}

export function ModelFamilyTimeline({ title, items }: { title: string; items: ReadonlyArray<ModelFamilyHistoryItemView> }) {
  return (
    <section className="vehicle-intelligence-card model-intelligence-variants-card">
      <div className="vehicle-intelligence-card-heading">
        <span>Model Family</span>
        <strong>{items.length.toLocaleString()} cataloged</strong>
      </div>
      <div className="model-intelligence-family-track" aria-label={`${title} family timeline`}>
        {items.map((item, index) => (
          <article key={item.id} className={item.current ? "is-current" : undefined}>
            <div>
              <span>{item.current ? "Current View" : `Variant ${index}`}</span>
              <strong>{item.name}</strong>
            </div>
            {item.years || item.productionCount ? (
              <dl>
                {item.years ? <div><dt>Years</dt><dd>{item.years}</dd></div> : null}
                {item.productionCount ? <div><dt>Production</dt><dd>{item.productionCount.toLocaleString()}</dd></div> : null}
              </dl>
            ) : null}
            {item.description ? <p>{item.description}</p> : null}
          </article>
        ))}
      </div>
    </section>
  );
}
