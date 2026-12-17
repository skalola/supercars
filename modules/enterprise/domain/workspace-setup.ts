import type { PartnerExperienceSlug } from "./partner-experiences";

const profiles = {
  "vehicle-manufacturers": {
    partnerType: "VEHICLE_MANUFACTURER", label: "Vehicle manufacturers", key: "vehicle",
    firstTest: "Resolve a sample catalog vehicle and check its missing configuration fields.",
    scope: "vehicle:resolve", apiHref: "/developers/docs#resolution", testHref: "/developers/playground",
  },
  "dealers": {
    partnerType: "DEALER", label: "Dealers", key: "vehicle",
    firstTest: "Resolve a sample inventory vehicle before assessing reconditioning. Check which installed equipment still needs confirmation.",
    scope: "vehicle:resolve", apiHref: "/developers/docs#resolution", testHref: "/developers/playground",
  },
  "parts-manufacturers": {
    partnerType: "PARTS_MANUFACTURER",
    label: "Parts suppliers", key: "fitment",
    firstTest: "Use the fitment fixture to check an application and review its evidence and missing requirements.",
    scope: "fitment:evaluate", apiHref: "/developers/docs#fitment", testHref: "/developers/workflows",
  },
  "parts-retailers": {
    partnerType: "PARTS_RESELLER",
    label: "Parts retailers", key: "parts",
    firstTest: "Send a sample Ferrari parts inquiry using the authorized sample dataset revision. Check the fitment evidence and basket or clarification.",
    scope: "parts:enquiry:execute", apiHref: "/developers/api#parts-enquiries", testHref: "/developers/assistant",
  },
  "service-platforms": {
    partnerType: "SERVICE_SHOP",
    label: "Repair shops", key: "service",
    firstTest: "Send a sample service assessment and check the recommended maintenance and any missing records.",
    scope: "maintenance:read", apiHref: "/developers/api#service-shop", testHref: "/developers/workflows?workflow=service-shop",
  },
} as const satisfies Record<PartnerExperienceSlug, {
  partnerType: string;
  label: string;
  key: "parts" | "service" | "vehicle" | "fitment";
  firstTest: string;
  scope: string;
  apiHref: string;
  testHref: string;
}>;

export function findSetupProfile(value: unknown): PartnerExperienceSlug | undefined {
  return typeof value === "string" && Object.hasOwn(profiles, value) ? value as PartnerExperienceSlug : undefined;
}

export { profiles as workspaceSetupProfiles };

export function workspaceSetupPath(organizationId: string, partner?: PartnerExperienceSlug) {
  const params = new URLSearchParams({ organizationId });
  if (partner) params.set("partner", partner);
  return `/developers/setup?${params}`;
}
