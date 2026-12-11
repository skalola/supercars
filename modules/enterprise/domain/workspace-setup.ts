import type { PartnerExperienceSlug } from "./partner-experiences";

const profiles = {
  "vehicle-manufacturers": {
    label: "Dealers & vehicle manufacturers", key: null,
    firstTest: "Resolve a documented sandbox VIN and check the factory configuration and missing fields.",
    scope: "vehicle:resolve", apiHref: "/developers/docs#resolution", testHref: "/developers/playground",
  },
  "parts-manufacturers": {
    label: "Parts suppliers", key: null,
    firstTest: "Use the fitment fixture to check an application and review its evidence and missing requirements.",
    scope: "fitment:evaluate", apiHref: "/developers/docs#fitment", testHref: "/developers/workflows",
  },
  "parts-retailers": {
    label: "Parts retailers", key: "parts",
    firstTest: "Send a sample Ferrari parts inquiry using the authorized sample dataset revision. Check the fitment evidence and basket or clarification.",
    scope: "parts:enquiry:execute", apiHref: "/developers/api#parts-enquiries", testHref: "/developers/assistant",
  },
  "service-platforms": {
    label: "Repair shops", key: "service",
    firstTest: "Send a sample service assessment and check the recommended maintenance and any missing records.",
    scope: "maintenance:read", apiHref: "/developers/api#service-shop", testHref: "/developers/workflows?workflow=service-shop",
  },
} as const satisfies Record<PartnerExperienceSlug, {
  label: string;
  key: "parts" | "service" | null;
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
