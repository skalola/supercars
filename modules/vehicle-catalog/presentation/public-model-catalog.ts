export type PublicModelCatalogSource = {
  name: string;
  slug: string;
  productionStartYear: number | null;
  productionEndYear: number | null;
  bodyStyle: string | null;
  category: string | null;
  images: ReadonlyArray<{ url: string; type: string | null }>;
};

export type PublicModelCatalogItem = {
  name: string;
  slug: string;
  production: { startYear: number | null; endYear: number | null };
  productionLabel: string;
  bodyStyle: string | null;
  category: string | null;
  heroImageUrl: string | null;
};

export function projectPublicModelCatalogItem(
  model: PublicModelCatalogSource,
): PublicModelCatalogItem {
  return {
    name: model.name,
    slug: model.slug,
    production: {
      startYear: model.productionStartYear,
      endYear: model.productionEndYear,
    },
    productionLabel: formatProductionYears(
      model.productionStartYear,
      model.productionEndYear,
    ),
    bodyStyle: model.bodyStyle,
    category: model.category,
    heroImageUrl: model.images[0]?.url ?? null,
  };
}

function formatProductionYears(start: number | null, end: number | null) {
  if (!start) return "Model history";
  if (!end) return `${start} - present`;
  return start === end ? String(start) : `${start} - ${end}`;
}
