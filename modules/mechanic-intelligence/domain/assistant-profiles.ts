import type { MechanicEvidence } from "./contracts";

export const MECHANIC_ASSISTANT_PROFILE_VERSION = "1.0.0" as const;

export type MechanicAssistantAudience = "CONSUMER" | "MANUFACTURER" | "PARTS_RETAILER" | "PARTS_MAKER" | "SERVICE_SHOP";

export type MechanicCapability = "EXPLAIN_MECHANICS" | "ASSESS_SYMPTOM" | "RESOLVE_VEHICLE" | "CHECK_RECALL" | "EVALUATE_MAINTENANCE" | "CHECK_FITMENT" | "FIND_PART" | "CHECK_STOCK" | "REVIEW_CATALOG" | "REVIEW_SERVICE_HISTORY" | "PREPARE_DRAFT";
type SourceType = MechanicEvidence["sourceType"];

type ProfileDefaults = {
  evidencePriority: readonly SourceType[];
  capabilities: readonly MechanicCapability[];
};

const mechanicCapabilities = ["EXPLAIN_MECHANICS", "ASSESS_SYMPTOM", "RESOLVE_VEHICLE", "CHECK_RECALL", "EVALUATE_MAINTENANCE", "REVIEW_SERVICE_HISTORY", "CHECK_FITMENT", "FIND_PART"] as const;
const defaults = {
  CONSUMER: {
    evidencePriority: ["REGULATORY", "OEM", "SERVICE_PROVIDER", "TRUSTED_REFERENCE", "PART_MANUFACTURER", "DERIVED", "OWNER_REPORTED"],
    capabilities: mechanicCapabilities,
  },
  MANUFACTURER: {
    evidencePriority: ["OEM", "REGULATORY", "SERVICE_PROVIDER", "PART_MANUFACTURER", "TRUSTED_REFERENCE", "DERIVED", "OWNER_REPORTED"],
    capabilities: mechanicCapabilities,
  },
  PARTS_RETAILER: {
    evidencePriority: ["PART_MANUFACTURER", "OEM", "SERVICE_PROVIDER", "REGULATORY", "TRUSTED_REFERENCE", "DERIVED", "OWNER_REPORTED"],
    capabilities: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "FIND_PART", "CHECK_STOCK", "PREPARE_DRAFT"],
  },
  PARTS_MAKER: {
    evidencePriority: ["OEM", "PART_MANUFACTURER", "REGULATORY", "TRUSTED_REFERENCE", "SERVICE_PROVIDER", "DERIVED", "OWNER_REPORTED"],
    capabilities: ["RESOLVE_VEHICLE", "CHECK_FITMENT", "REVIEW_CATALOG"],
  },
  SERVICE_SHOP: {
    evidencePriority: ["OEM", "SERVICE_PROVIDER", "REGULATORY", "TRUSTED_REFERENCE", "PART_MANUFACTURER", "DERIVED", "OWNER_REPORTED"],
    capabilities: [...mechanicCapabilities, "PREPARE_DRAFT"],
  },
} as const satisfies Record<MechanicAssistantAudience, ProfileDefaults>;

type ProfileBase = ProfileDefaults & { version: typeof MECHANIC_ASSISTANT_PROFILE_VERSION };
export type MechanicAssistantProfile = ProfileBase & (
  | { id: `manufacturer:${string}`; audience: "MANUFACTURER"; makeSlug: string; label: string }
  | { id: "consumer"; audience: "CONSUMER"; makeSlug: null; label: string }
  | { id: "parts-retailer"; audience: "PARTS_RETAILER"; makeSlug: null; label: string }
  | { id: "parts-maker" | "service-shop"; audience: "PARTS_MAKER" | "SERVICE_SHOP"; makeSlug: null; label: string }
);

export function createManufacturerMechanicProfile(make: { slug: string; displayName: string }): MechanicAssistantProfile {
  return {
    ...defaults.MANUFACTURER, version: MECHANIC_ASSISTANT_PROFILE_VERSION, id: `manufacturer:${make.slug}`,
    audience: "MANUFACTURER", makeSlug: make.slug, label: `${make.displayName} assistant`,
  };
}

export const MECHANIC_GENERAL_PROFILES = {
  CONSUMER: { ...defaults.CONSUMER, version: MECHANIC_ASSISTANT_PROFILE_VERSION, id: "consumer", audience: "CONSUMER", makeSlug: null, label: "Mechanic assistant" },
  PARTS_RETAILER: { ...defaults.PARTS_RETAILER, version: MECHANIC_ASSISTANT_PROFILE_VERSION, id: "parts-retailer", audience: "PARTS_RETAILER", makeSlug: null, label: "Parts retailer" },
  PARTS_MAKER: { ...defaults.PARTS_MAKER, version: MECHANIC_ASSISTANT_PROFILE_VERSION, id: "parts-maker", audience: "PARTS_MAKER", makeSlug: null, label: "Parts maker" },
  SERVICE_SHOP: { ...defaults.SERVICE_SHOP, version: MECHANIC_ASSISTANT_PROFILE_VERSION, id: "service-shop", audience: "SERVICE_SHOP", makeSlug: null, label: "Service shop" },
} as const satisfies Record<Exclude<MechanicAssistantAudience, "MANUFACTURER">, MechanicAssistantProfile>;
