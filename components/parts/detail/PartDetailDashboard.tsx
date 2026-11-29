/* eslint-disable @next/next/no-img-element */

import type { PublicPartDetail } from "@/modules/parts-catalog/application/public-part-detail-query";
import {
  formatDate, formatEnumLabel, formatGain, getInstallTimeLabel, getStatusTone, getTuningLabel, inferMaterial,
  type FitmentRow,
} from "./part-detail-formatters";
import { PartDetailGainMeter, PartDetailSpec, PartDetailStat } from "./PartDetailShared";

export function PartDetailDashboard({ part, fitmentRows, trackingReady }: { part: PublicPartDetail; fitmentRows: FitmentRow[]; trackingReady: boolean }) {
  return (
    <section className="part-detail-dashboard-grid">
      <article className="part-detail-panel">
        <div className="part-detail-panel-heading"><span>▣</span><h2>Part Passport</h2></div>
        <div className="part-detail-passport-summary">
          {part.brand.logoUrl ? <img src={part.brand.logoUrl} alt="" /> : <div>{part.brand.name.slice(0, 2)}</div>}
          <section><span>{part.brand.name}</span><strong>{part.name}</strong><em className={getStatusTone(part.sourceConfidence)}>{formatEnumLabel(part.sourceConfidence)}</em></section>
        </div>
        {part.description ? <p className="part-detail-note">{part.description}</p> : null}
        <dl className="part-detail-source-list">
          <PartDetailSpec label="Brand" value={part.brand.name} />
          <PartDetailSpec label="System" value={part.catalogNode?.name || part.category.name} />
          <PartDetailSpec label="Category" value={part.category.name} />
          <PartDetailSpec label="Component Type" value={part.componentType || part.name} />
          <PartDetailSpec label="Part Number" value={part.partNumber || "Not listed"} />
          <PartDetailSpec label="OEM Number" value={part.oemPartNumber || "Not listed"} />
          <PartDetailSpec label="Material" value={inferMaterial(part)} />
          <PartDetailSpec label="Canonical Source" value={part.sourceName || "Not captured"} />
          <PartDetailSpec label="Source Catalog" value={formatEnumLabel(part.sourceCatalog) || "Not captured"} />
          <PartDetailSpec label="Source Category" value={part.sourceCategory || "Not captured"} />
          <PartDetailSpec label="Diagram Reference" value={part.diagramReference || "Not captured"} />
          <PartDetailSpec label="Last Checked" value={formatDate(part.lastCheckedAt)} />
          <PartDetailSpec label="Tracking" value={trackingReady ? "Affiliate ready" : formatEnumLabel(part.trackingStatus)} />
        </dl>
      </article>
      <article className="part-detail-panel">
        <div className="part-detail-panel-heading"><span>▰</span><h2>Fitment</h2>{fitmentRows.length > 0 ? <em>{fitmentRows.length.toLocaleString()} records</em> : null}</div>
        {fitmentRows.length === 0 ? <p className="part-detail-muted">Universal or unscoped fitment. Verify against the retailer before ordering.</p>
          : <div className="part-detail-fitment-list">{fitmentRows.slice(0, 6).map((fitment) => <div key={`${fitment.label}-${fitment.detail}`}><strong>{fitment.label}</strong><span>{fitment.detail}</span></div>)}</div>}
      </article>
      <article className="part-detail-panel part-detail-performance-panel">
        <div className="part-detail-panel-heading"><span>▰</span><h2>Performance Impact</h2></div>
        <div className="part-detail-performance-stats"><PartDetailStat label="HP Gain" value={formatGain(part.estimatedHpGain, "HP")} /><PartDetailStat label="TQ Gain" value={formatGain(part.estimatedTorqueGain, "TQ")} /><PartDetailStat label="Basis" value={part.gainBasis ? "Source stated" : "Not captured"} /></div>
        <div className="part-detail-impact-meter" aria-label="Estimated horsepower and torque gains">
          <PartDetailGainMeter label="Power Gain" value={part.estimatedHpGain} unit="HP" tone="power" />
          <PartDetailGainMeter label="Torque Gain" value={part.estimatedTorqueGain} unit="TQ" tone="torque" />
          <p>{part.gainBasis ? "Performance values are stored from the captured source claim. Dyno curve data is not captured yet." : "No source-backed performance claim is captured yet."}</p>
        </div>
        {part.gainBasis ? <p className="part-detail-note">{part.gainBasis}</p> : null}
      </article>
      <article className="part-detail-panel">
        <div className="part-detail-panel-heading"><span>✕</span><h2>Installation</h2></div>
        <dl className="part-detail-source-list">
          <PartDetailSpec label="Install Time" value={getInstallTimeLabel(part.installComplexity)} />
          <PartDetailSpec label="Difficulty" value={formatEnumLabel(part.installComplexity) || "Review needed"} />
          <PartDetailSpec label="Requires Tuning" value={getTuningLabel(part.category.slug)} />
          <PartDetailSpec label="Notes" value={part.notes || "Professional installation recommended for performance parts."} />
        </dl>
      </article>
    </section>
  );
}
