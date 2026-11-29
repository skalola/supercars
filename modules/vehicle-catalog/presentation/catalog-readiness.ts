export type CatalogReadinessSource = {
  modelCount: number;
  imageCount: number;
  completeCoreSpecCount: number;
  descriptionCount: number;
  specificMaintenanceCount: number;
};

export type CatalogReadinessView = {
  status: "READY" | "IN_PROGRESS" | "EMPTY";
  statusLabel: string;
  modelCount: number;
  imageCoveragePercent: number;
  specificationCoveragePercent: number;
  descriptionCoveragePercent: number;
  hasMaintenanceIntelligence: boolean;
};

export function projectCatalogReadiness(
  source: CatalogReadinessSource,
): CatalogReadinessView {
  const imageCoveragePercent = percentage(source.imageCount, source.modelCount);
  const specificationCoveragePercent = percentage(
    source.completeCoreSpecCount,
    source.modelCount,
  );
  const descriptionCoveragePercent = percentage(
    source.descriptionCount,
    source.modelCount,
  );
  const ready = source.modelCount > 0
    && imageCoveragePercent === 100
    && specificationCoveragePercent === 100
    && descriptionCoveragePercent === 100
    && source.specificMaintenanceCount > 0;
  const status = source.modelCount === 0 ? "EMPTY" : ready ? "READY" : "IN_PROGRESS";

  return {
    status,
    statusLabel: status === "READY"
      ? "Enterprise ready"
      : status === "EMPTY"
        ? "No catalog"
        : "Coverage in progress",
    modelCount: source.modelCount,
    imageCoveragePercent,
    specificationCoveragePercent,
    descriptionCoveragePercent,
    hasMaintenanceIntelligence: source.specificMaintenanceCount > 0,
  };
}

function percentage(value: number, total: number) {
  return total > 0 ? Math.round(value / total * 100) : 0;
}
