import type { ModelFamilyHistoryItemView } from "@/modules/vehicle-workspace/presentation/contracts";

export function ModelHistoryCard({ makeName, description }: { makeName: string; description: string }) {
  return (
    <section className="vehicle-intelligence-card model-intelligence-history-card">
      <div className="vehicle-intelligence-card-heading">
        <span>History</span>
        <strong>{makeName}</strong>
      </div>
      <p>{description}</p>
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
