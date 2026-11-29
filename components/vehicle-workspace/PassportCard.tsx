/* eslint-disable @next/next/no-img-element */

import Link from "next/link";
import type { PassportCardView } from "@/modules/vehicle-workspace/presentation/contracts";

export function PassportCard({ view }: { view: PassportCardView }) {
  return (
    <section className="vehicle-intelligence-card vehicle-intelligence-passport-card">
      <div className="vehicle-intelligence-card-heading">
        <span>{view.title}</span>
        <strong>{view.status}</strong>
      </div>
      {view.logoUrl ? <img className="vehicle-intelligence-passport-watermark" src={view.logoUrl} alt="" loading="lazy" /> : null}
      <div className="vehicle-intelligence-spec-grid vehicle-intelligence-passport-specs">
        {view.fields.map((field) => (
          <div key={field.label}>
            <span>{field.label}</span>
            <strong>{field.value}</strong>
          </div>
        ))}
      </div>
      {view.source ? (
        <div className="model-intelligence-source-note">
          <span>Model Data Source</span>
          {view.source.href ? (
            <Link href={view.source.href} target="_blank" rel="noreferrer">{view.source.label}</Link>
          ) : (
            <strong>{view.source.label}</strong>
          )}
        </div>
      ) : null}
    </section>
  );
}
