import type { EnterpriseScope } from "./access-scopes";
import { SANDBOX_VEHICLE_FIXTURES } from "./sandbox-policy";

export const SERVICE_SHOP_SANDBOX = {
  credentialName: "Service Shop test key",
  scope: "maintenance:read" satisfies EnterpriseScope,
  operation: "maintenance.evaluate",
  requestLimit: 5,
  windowSeconds: 3600,
  expiresInDays: 7,
  manufacturers: SANDBOX_VEHICLE_FIXTURES.map(({ make }) => make.toLowerCase()),
} as const;

export const DEVELOPER_WORKSPACE_OFFERS = [
  {
    id: "professional", name: "Professional",
    audience: "Parts makers and service shops",
    includes: ["Team workspace", "Authorized company data", "Included inquiry usage"],
  },
  {
    id: "business", name: "Business",
    audience: "Companies embedding SupercarDash",
    includes: ["Production API and embedding", "Catalog integrations", "Usage statements and spend controls"],
  },
  {
    id: "manufacturer-enterprise", name: "Manufacturer Enterprise",
    audience: "Manufacturers and authorized partners",
    includes: ["White-label make profile", "Licensed manufacturer sources", "Contracted support and routing"],
  },
] as const;
