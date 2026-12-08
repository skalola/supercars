export type PartsCategoryRow = {
  id: string;
  name: string;
  slug: string;
  iconUrl: string;
  partCount: number;
};

export type PartsBrandRow = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  logoBackground: string;
  logoNeedsReview: boolean;
  partCount: number;
};

export type PartsStorePartRow = {
  id: string;
  name: string;
  partNumber: string | null;
  detailPath: string;
  description: string | null;
  imageUrl: string | null;
  priceLabel: string;
  hpGainLabel: string | null;
  torqueGainLabel: string | null;
  categoryId: string;
  categoryName: string;
  brandId: string;
  brandName: string;
  brandLogoUrl: string | null;
  brandLogoBackground: string;
  brandLogoNeedsReview: boolean;
  fitmentSummary: string | null;
  fitmentCount: number;
};

export type PartsGarageCarRow = {
  id: string;
  label: string;
  detail: string;
  makeId: string;
  modelId: string;
  modelSlug: string;
  year: number | null;
  imageUrl: string | null;
  makeName?: string;
  makeSlug?: string;
  makeLogoUrl?: string | null;
  modelName?: string;
  variant?: string | null;
  engine?: string | null;
  horsepower?: string | number | null;
  torque?: string | number | null;
  weight?: string | number | null;
  drivetrain?: string | null;
  transmission?: string | null;
  aspiration?: string | null;
  buildStage?: string;
  detailPath?: string;
  exactOwnedVehicle?: boolean;
};
