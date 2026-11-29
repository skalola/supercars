import type { ViewerVisibility } from "../domain/visibility";

export type VehicleWorkspaceKind = "MODEL" | "VIN";

export type VehicleImageView = {
  key: string;
  url: string;
  alt: string;
  caption: string | null;
  attribution: string | null;
  attributionUrl: string | null;
};

export type ModelIdentityView = {
  make: { name: string; slug: string; logoUrl: string | null };
  model: { name: string; slug: string };
  production: { startYear: number | null; endYear: number | null };
  category: string | null;
  bodyStyle: string | null;
  description: string | null;
  heroImage: VehicleImageView | null;
};

export type VehiclePassportView = {
  vin: string;
  year: number;
  trim: string | null;
  color: string | null;
  mileage: number | null;
  status: string;
  specifications: ReadonlyArray<{ label: string; value: string }>;
};

export type PassportFieldView = {
  label: string;
  value: string;
};

export type PassportCardView = {
  title: "Model Passport" | "Vehicle Passport";
  status: string;
  logoUrl: string | null;
  fields: ReadonlyArray<PassportFieldView>;
  source: { label: string; href: string | null } | null;
};

export type ModelFamilyHistoryItemView = {
  id: string;
  name: string;
  years: string | null;
  productionCount: number | null;
  description: string | null;
  current: boolean;
};

export type ServiceRecordView = {
  id: string;
  serviceDate: string;
  mileage: number | null;
  description: string;
  shopName: string | null;
  cost: number | null;
};

export type MaintenanceRecommendationView = {
  id: string;
  serviceName: string;
  description: string | null;
  dueAt: string;
  intervalLabel: string;
  priority: string;
};

export type MarketIntelligenceView = {
  status: "AVAILABLE" | "PENDING" | "STALE";
  range: { low: number; high: number; average: number } | null;
  activeListingCount: number;
  recentSaleCount: number;
  trend: string | null;
  freshness: string | null;
};

export type VehicleWorkspaceView = {
  kind: VehicleWorkspaceKind;
  identity: ModelIdentityView;
  passport: VehiclePassportView | null;
  serviceRecords: ReadonlyArray<ServiceRecordView>;
  maintenance: ReadonlyArray<MaintenanceRecommendationView>;
  market: MarketIntelligenceView;
};

export type VehicleWorkspaceField = {
  module: "IDENTITY" | "HISTORY" | "SERVICE" | "MAINTENANCE" | "MARKET" | "BUILD" | "OWNERSHIP" | "DOCUMENTS";
  visibility: ViewerVisibility;
  transferable: boolean;
  sharedCacheEligible: boolean;
};

export const VEHICLE_WORKSPACE_FIELD_POLICY = {
  "identity.make": { module: "IDENTITY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: true },
  "identity.model": { module: "IDENTITY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: true },
  "identity.specifications": { module: "IDENTITY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: true },
  "passport.vin": { module: "IDENTITY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "passport.mileage": { module: "IDENTITY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "history.transferableEvents": { module: "HISTORY", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "service.records": { module: "SERVICE", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "service.recordCost": { module: "SERVICE", visibility: "OWNER", transferable: false, sharedCacheEligible: false },
  "maintenance.recommendations": { module: "MAINTENANCE", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "market.summary": { module: "MARKET", visibility: "PUBLIC", transferable: true, sharedCacheEligible: true },
  "build.installedParts": { module: "BUILD", visibility: "PUBLIC", transferable: true, sharedCacheEligible: false },
  "ownership.ownerId": { module: "OWNERSHIP", visibility: "INTERNAL", transferable: false, sharedCacheEligible: false },
  "ownership.management": { module: "OWNERSHIP", visibility: "OWNER", transferable: false, sharedCacheEligible: false },
  "documents.metadata": { module: "DOCUMENTS", visibility: "OWNER", transferable: false, sharedCacheEligible: false },
  "documents.file": { module: "DOCUMENTS", visibility: "OWNER", transferable: false, sharedCacheEligible: false },
} as const satisfies Record<string, VehicleWorkspaceField>;
