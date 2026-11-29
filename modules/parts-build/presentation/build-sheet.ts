export type InstalledBuildPartSource = {
  id: string;
  customName?: string | null;
  customBrandName?: string | null;
  installedDate?: string | null;
  part?: {
    name: string;
    retailPriceCents?: number | null;
    brand?: { name: string } | null;
    category?: { name: string } | null;
  } | null;
  category?: { name: string } | null;
};

export type ManualModificationSource = {
  id: string;
  name: string;
  brand?: string | null;
  installedDate?: string | null;
  catalogInstall?: { id: string } | null;
};

export type BuildSheetRow = {
  id: string;
  categoryLabel: string;
  partLabel: string;
  detailLabel: string;
  source: "CATALOG" | "MANUAL";
};

export type BuildPerformanceView = {
  stockHorsepowerLabel: string;
  currentHorsepowerLabel: string;
  stockTorqueLabel: string;
  currentTorqueLabel: string;
  horsepowerGainLabel: string | null;
  torqueGainLabel: string | null;
};

export function projectBuildSheet(
  installedParts: InstalledBuildPartSource[],
  modifications: ManualModificationSource[],
): BuildSheetRow[] {
  const catalogRows = installedParts.map((installedPart): BuildSheetRow => {
    const label = installedPart.part?.name || installedPart.customName || "Owner-reported part";
    const brand = installedPart.part?.brand?.name || installedPart.customBrandName;
    const category = installedPart.part?.category?.name || installedPart.category?.name;
    const price = installedPart.part?.retailPriceCents
      ? `$${Math.round(installedPart.part.retailPriceCents / 100).toLocaleString("en-US")}`
      : null;

    return {
      id: installedPart.id,
      categoryLabel: category || "Build",
      partLabel: [brand, label].filter(Boolean).join(" · "),
      detailLabel: [price, installedPart.installedDate].filter(Boolean).join(" · ") || "Pending",
      source: "CATALOG",
    };
  });
  const manualRows = modifications
    .filter((modification) => !modification.catalogInstall)
    .map((modification): BuildSheetRow => ({
      id: modification.id,
      categoryLabel: "Manual",
      partLabel: [modification.brand, modification.name].filter(Boolean).join(" · "),
      detailLabel: modification.installedDate || "Pending",
      source: "MANUAL",
    }));

  return [...catalogRows, ...manualRows];
}

export function projectBuildPerformance(performance: {
  stockHorsepower: number | null;
  modifiedHorsepower: number | null;
  stockTorque: number | null;
  modifiedTorque: number | null;
  hpGain: number;
  torqueGain: number;
}): BuildPerformanceView {
  return {
    stockHorsepowerLabel: formatMetric(performance.stockHorsepower, "hp"),
    currentHorsepowerLabel: formatMetric(performance.modifiedHorsepower, "hp"),
    stockTorqueLabel: formatMetric(performance.stockTorque, "lb-ft"),
    currentTorqueLabel: formatMetric(performance.modifiedTorque, "lb-ft"),
    horsepowerGainLabel: performance.hpGain ? `+${performance.hpGain.toLocaleString("en-US")} hp` : null,
    torqueGainLabel: performance.torqueGain ? `+${performance.torqueGain.toLocaleString("en-US")} lb-ft` : null,
  };
}

function formatMetric(value: number | null, unit: string) {
  return value === null ? "Pending" : `${Math.round(value).toLocaleString("en-US")} ${unit}`;
}
