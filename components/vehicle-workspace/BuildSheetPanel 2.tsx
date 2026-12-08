import type { BuildPerformanceView, BuildSheetRow } from "@/modules/parts-build/presentation/build-sheet";

type BuildSheetPanelProps = {
  rows: BuildSheetRow[];
  performance: BuildPerformanceView;
};

export function BuildSheetPanel({ rows, performance }: BuildSheetPanelProps) {
  return (
    <section className="vehicle-intelligence-card">
      <div className="vehicle-intelligence-card-heading">
        <span>Mod List / Build Sheet</span>
        <strong>{rows.length.toLocaleString("en-US")} logged</strong>
      </div>
      {rows.length > 0 ? (
        <>
          <div className="vehicle-intelligence-mini-stats" aria-label="Current build performance">
            <article>
              <span>Current Power</span>
              <strong>{performance.currentHorsepowerLabel}</strong>
              {performance.horsepowerGainLabel ? <small>{performance.horsepowerGainLabel}</small> : null}
            </article>
            <article>
              <span>Current Torque</span>
              <strong>{performance.currentTorqueLabel}</strong>
              {performance.torqueGainLabel ? <small>{performance.torqueGainLabel}</small> : null}
            </article>
          </div>
          <div className="vehicle-intelligence-mod-list">
            <div className="vehicle-intelligence-mod-header" aria-hidden="true">
              <span>Category</span>
              <span>Part / Brand</span>
              <span>Cost / Installed</span>
            </div>
            {rows.map((row) => (
              <article key={`${row.source}:${row.id}`}>
                <span>{row.categoryLabel}</span>
                <strong>{row.partLabel}</strong>
                <small>{row.detailLabel}</small>
              </article>
            ))}
          </div>
        </>
      ) : (
        <p className="vehicle-intelligence-empty">No parts or modifications logged yet.</p>
      )}
    </section>
  );
}
