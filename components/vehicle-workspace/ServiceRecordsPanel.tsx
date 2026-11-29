import type { ReactNode } from "react";
import type { ServiceRecordRow } from "@/modules/service-intelligence/presentation/service-records";

function ServiceRecordRows({ records }: { records: ReadonlyArray<ServiceRecordRow> }) {
  return records.map((record) => (
    <article key={record.id}>
      <time>{record.dateLabel}</time>
      <span>{record.mileageLabel}</span>
      <span>{record.shopLabel}</span>
      <strong>{record.descriptionLabel}</strong>
      <span>{record.documentLabel}</span>
    </article>
  ));
}

export function ServiceRecordsPanel({ actions, records, previewCount = 4 }: { actions?: ReactNode; records: ReadonlyArray<ServiceRecordRow>; previewCount?: number }) {
  const visibleRecords = records.slice(0, previewCount);
  const hiddenRecords = records.slice(previewCount);
  return (
    <section className="vehicle-intelligence-card vehicle-intelligence-service-card">
      <div className="vehicle-intelligence-card-heading">
        <span>Service Records</span>
        <div className="vehicle-intelligence-service-heading-actions">
          <strong>{records.length.toLocaleString()} record{records.length === 1 ? "" : "s"}</strong>
          {actions}
        </div>
      </div>
      <div className="vehicle-intelligence-record-list">
        <div className="vehicle-intelligence-record-header" aria-hidden="true">
          <span>Date</span><span>Mileage</span><span>Shop</span><span>Description</span><span>Documents</span>
        </div>
        {records.length > 0 ? (
          <>
            <ServiceRecordRows records={visibleRecords} />
            {hiddenRecords.length > 0 ? (
              <details className="vehicle-intelligence-record-details">
                <div className="vehicle-intelligence-record-extra"><ServiceRecordRows records={hiddenRecords} /></div>
                <summary className="vehicle-intelligence-footer-link">
                  <span className="vehicle-intelligence-record-show">View All Records</span>
                  <span className="vehicle-intelligence-record-hide">Hide Records</span>
                </summary>
              </details>
            ) : null}
          </>
        ) : <p className="vehicle-intelligence-empty vehicle-intelligence-record-empty">No service records yet.</p>}
      </div>
    </section>
  );
}
