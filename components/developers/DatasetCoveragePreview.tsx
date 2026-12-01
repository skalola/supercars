import { summarizeDatasetCoverage } from "@/modules/demand-recovery/domain/dataset-coverage";

type Coverage = ReturnType<typeof summarizeDatasetCoverage>["coverage"][number];

function yearLabel({ from, to }: Coverage) {
  if (from !== undefined && to !== undefined) return from === to ? String(from) : `${from}–${to}`;
  if (from !== undefined) return `From ${from} · end year missing`;
  if (to !== undefined) return `Through ${to} · start year missing`;
  return "Model years missing";
}

export function DatasetCoveragePreview({ rows, now }: { rows: readonly Record<string, string | number>[]; now: Date }) {
  const summary = summarizeDatasetCoverage(rows, now);
  return <div className="developer-dataset-coverage">
    <h4>Catalog coverage</h4>
    <p className="developer-muted">This preview summarizes supplied records. Confirm rights and fitment with your catalog reviewer before activation.</p>
    {summary.coverage.length === 0 ? <p>No application records supplied.</p> : <details open={summary.coverage.length <= 6}>
      <summary>Vehicle coverage ({summary.coverage.length} groups)</summary>
      <ul>{summary.coverage.map((item) => <li key={JSON.stringify([item.make, item.model, item.from, item.to])}>
        {item.make} {item.model} · {yearLabel(item)} · {item.applications} application rows · {item.exclusions} {item.exclusions === 1 ? "exclusion" : "exclusions"}
      </li>)}</ul>
    </details>}
    <ul aria-label="Coverage gaps">
      <li>{summary.currentStock} current stock records · {summary.outOfDateStock} expired or future-dated</li>
      <li>{summary.skusWithoutStock} {summary.skusWithoutStock === 1 ? "application SKU" : "application SKUs"} missing stock records</li>
      <li>{summary.incompletePrice} stock records missing package price or currency</li>
      <li>{summary.applicationsWithoutYearBounds} application records missing one or both year bounds</li>
    </ul>
  </div>;
}
