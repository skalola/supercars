import type { ReactNode } from "react";

export function EvidenceDetails({
  title = "Evidence and assumptions",
  rows,
}: {
  title?: string;
  rows: readonly { label: string; value: ReactNode }[];
}) {
  return (
    <details className="show-evidence">
      <summary>{title}</summary>
      <dl>
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
