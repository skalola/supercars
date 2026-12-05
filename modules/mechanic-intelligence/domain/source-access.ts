import type { MechanicAssistantProfile } from "./assistant-profiles";
import type { MechanicEvidence, VehicleConfigurationReference } from "./contracts";

export type MechanicSourceUse = "CONSUMER_DISPLAY" | "MANUFACTURER_DISPLAY" | "B2B_DISPLAY" | "B2B_API" | "TRAINING";

export type MechanicEvidenceAccess = {
  evidence: MechanicEvidence;
  approvedUses: readonly MechanicSourceUse[];
  access: { kind: "PUBLIC" } | { kind: "ORGANIZATION"; organizationId: string };
  makeSlugs: readonly string[] | null;
  modelIds: readonly string[] | null;
  marketCodes: readonly string[] | null;
  variantIds: readonly string[] | null;
  years: { from: number; to: number } | null;
  validUntil: Date | null;
};

type SourceScope = {
  profile: MechanicAssistantProfile;
  use: MechanicSourceUse;
  organizationId: string | null;
  makeSlug: string | null;
  vehicle: Pick<VehicleConfigurationReference, "modelId" | "variantId" | "year" | "region"> | null;
  now: Date;
};

const publicDisplayUse = {
  CONSUMER: "CONSUMER_DISPLAY",
  MANUFACTURER: "MANUFACTURER_DISPLAY",
  PARTS_RETAILER: "B2B_DISPLAY",
  PARTS_MAKER: "B2B_DISPLAY",
  SERVICE_SHOP: "B2B_DISPLAY",
} as const;

export function isMechanicSourceAllowed(source: MechanicEvidenceAccess, scope: SourceScope) {
  const { profile, use, organizationId, makeSlug, vehicle, now } = scope;
  if (use === "B2B_API" && (profile.audience === "CONSUMER" || profile.audience === "MANUFACTURER")) return false;
  if (use !== "TRAINING" && use !== "B2B_API" && use !== publicDisplayUse[profile.audience]) return false;
  if (profile.makeSlug && makeSlug !== profile.makeSlug) return false;
  if (source.access.kind === "ORGANIZATION" && source.access.organizationId !== organizationId) return false;
  if (source.evidence.usageRights !== "PERMITTED" || !source.approvedUses.includes(use)) return false;
  if (source.evidence.verificationStatus !== "VERIFIED" && source.evidence.verificationStatus !== "REVIEWED") return false;
  if (source.validUntil && !(source.validUntil > now)) return false;

  const year = vehicle?.year;
  return matches(source.makeSlugs, makeSlug) && matches(source.modelIds, vehicle?.modelId ?? null)
    && matches(source.marketCodes, vehicle?.region ?? null) && matches(source.variantIds, vehicle?.variantId ?? null)
    && (source.years === null || (year != null && Number.isInteger(year) && year >= source.years.from && year <= source.years.to));
}

function matches(allowed: readonly string[] | null, value: string | null) {
  return allowed === null || (value !== null && allowed.includes(value));
}

export function rankMechanicSources(sources: readonly MechanicEvidenceAccess[], scope: SourceScope) {
  return sources.filter((source) => isMechanicSourceAllowed(source, scope)).sort((left, right) => {
    const quality = Number(right.evidence.verificationStatus === "VERIFIED") - Number(left.evidence.verificationStatus === "VERIFIED");
    const sourcePriority = scope.profile.evidencePriority.indexOf(left.evidence.sourceType) - scope.profile.evidencePriority.indexOf(right.evidence.sourceType);
    return quality || sourcePriority || left.evidence.id.localeCompare(right.evidence.id, "en");
  });
}
