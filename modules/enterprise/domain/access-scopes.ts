export const ENTERPRISE_SCOPES = [
  "catalog:read",
  "market:read",
  "maintenance:read",
  "parts:read",
  "vehicle:read",
  "vehicle-owner:read",
  "vehicle:resolve",
  "fitment:evaluate",
  "mechanic:read",
  "vehicle:event:write",
  "batch:execute",
  "parts:enquiry:execute",
  "parts:usage:read",
] as const;

export type EnterpriseScope = typeof ENTERPRISE_SCOPES[number];

export const PUBLIC_ENTERPRISE_SCOPES = ["catalog:read"] as const satisfies
  ReadonlyArray<EnterpriseScope>;

export type EnterpriseResource =
  | "PUBLIC_CATALOG"
  | "MARKET_INTELLIGENCE"
  | "MAINTENANCE_INTELLIGENCE"
  | "PARTS_CATALOG"
  | "VEHICLE_PASSPORT"
  | "OWNER_DATA"
  | "VEHICLE_RESOLUTION"
  | "FITMENT_EVALUATION"
  | "MECHANIC_INTELLIGENCE"
  | "VEHICLE_EVENT_WRITE"
  | "BATCH_EXECUTION"
  | "PARTS_ENQUIRY_EXECUTION"
  | "PARTS_USAGE_REPORT";

const REQUIRED_SCOPE: Record<EnterpriseResource, EnterpriseScope> = {
  PUBLIC_CATALOG: "catalog:read",
  MARKET_INTELLIGENCE: "market:read",
  MAINTENANCE_INTELLIGENCE: "maintenance:read",
  PARTS_CATALOG: "parts:read",
  VEHICLE_PASSPORT: "vehicle:read",
  OWNER_DATA: "vehicle-owner:read",
  VEHICLE_RESOLUTION: "vehicle:resolve",
  FITMENT_EVALUATION: "fitment:evaluate",
  MECHANIC_INTELLIGENCE: "mechanic:read",
  VEHICLE_EVENT_WRITE: "vehicle:event:write",
  BATCH_EXECUTION: "batch:execute",
  PARTS_ENQUIRY_EXECUTION: "parts:enquiry:execute",
  PARTS_USAGE_REPORT: "parts:usage:read",
};

export function canAccessEnterpriseResource(
  grantedScopes: ReadonlyArray<EnterpriseScope>,
  resource: EnterpriseResource,
) {
  return grantedScopes.includes(REQUIRED_SCOPE[resource]);
}

export function requiredEnterpriseScope(resource: EnterpriseResource) {
  return REQUIRED_SCOPE[resource];
}
