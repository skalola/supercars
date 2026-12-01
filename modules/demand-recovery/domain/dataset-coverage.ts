import { fresh } from "./recovery-case-planner";

type CatalogRow = Record<string, string | number>;

export function summarizeDatasetCoverage(records: readonly CatalogRow[], now: Date) {
  const applications = records.filter((row) => row.kind === "APPLICATION");
  const stock = records.filter((row) => row.kind === "INVENTORY");
  const covered = new Map<string, { make: string; model: string; from?: number; to?: number; applications: number; exclusions: number }>();

  for (const row of applications) {
    const make = String(row.make);
    const model = String(row.model);
    const from = typeof row.yearStart === "number" ? row.yearStart : undefined;
    const to = typeof row.yearEnd === "number" ? row.yearEnd : undefined;
    const key = JSON.stringify([make.toLowerCase(), model.toLowerCase(), from, to]);
    const item = covered.get(key) ?? { make, model, from, to, applications: 0, exclusions: 0 };
    if (row.fitmentDecision === "EXCLUDED") item.exclusions++;
    else item.applications++;
    covered.set(key, item);
  }

  const stockSkus = new Set(stock.map(({ productReference }) => productReference));
  const applicableSkus = new Set(applications.filter((row) => row.fitmentDecision !== "EXCLUDED").map(({ productReference }) => productReference));
  const currentStock = stock.filter((row) => fresh(row.checkedAt, now)).length;
  return {
    coverage: [...covered.values()].sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model)
      || (a.from ?? 0) - (b.from ?? 0) || (a.to ?? 0) - (b.to ?? 0)),
    currentStock,
    outOfDateStock: stock.length - currentStock,
    skusWithoutStock: [...applicableSkus].filter((sku) => !stockSkus.has(sku)).length,
    incompletePrice: stock.filter((row) => typeof row.unitPriceMinor !== "number" || typeof row.currency !== "string").length,
    applicationsWithoutYearBounds: applications.filter((row) => row.yearStart === undefined || row.yearEnd === undefined).length,
  };
}
