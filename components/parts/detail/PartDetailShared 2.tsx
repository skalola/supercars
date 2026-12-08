export function PartDetailStat({ label, value }: { label: string; value: string }) {
  return (
    <div className={`part-detail-spec-tile${value === "Not captured" ? " is-muted" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function PartDetailGainMeter({
  label, value, unit, tone,
}: { label: string; value: number | null; unit: string; tone: "power" | "torque" }) {
  const width = value === null ? 0 : Math.max(8, Math.min(100, Math.round((Math.abs(value) / 80) * 100)));
  return (
    <div className={`part-detail-gain-meter is-${tone}${value === null ? " is-muted" : ""}`}>
      <div><span>{label}</span><strong>{value === null ? "Not captured" : `+${value.toLocaleString()} ${unit}`}</strong></div>
      <div className="part-detail-gain-track" aria-hidden="true"><i style={{ width: `${width}%` }} /></div>
    </div>
  );
}

export function PartDetailSpec({ label, value }: { label: string; value: string }) {
  return <div><dt>{label}</dt><dd>{value}</dd></div>;
}
