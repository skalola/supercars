import type { EnterpriseScope } from "./access-scopes";
import { SANDBOX_VEHICLE_FIXTURES } from "./sandbox-policy";

const quickstartLimits = { requestLimit: 5, windowSeconds: 3600, expiresInDays: 7 } as const;
const ferrari = ["ferrari"] as const;

export const WORKSPACE_QUICKSTART_KEYS = {
  service: {
    ...quickstartLimits,
    credentialName: "Service Shop test key",
    scope: "maintenance:read",
    operation: "maintenance.evaluate",
    manufacturers: SANDBOX_VEHICLE_FIXTURES.map(({ make }) => make.toLowerCase()),
  },
  vehicle: {
    ...quickstartLimits,
    credentialName: "Vehicle resolution test key",
    scope: "vehicle:resolve",
    operation: "vehicle.resolve",
    manufacturers: ferrari,
  },
  fitment: {
    ...quickstartLimits,
    credentialName: "Fitment test key",
    scope: "fitment:evaluate",
    operation: "fitment.evaluate",
    manufacturers: ferrari,
  },
} as const satisfies Record<string, {
  credentialName: string; scope: EnterpriseScope; operation: string;
  manufacturers: readonly string[]; requestLimit: number; windowSeconds: number; expiresInDays: number;
}>;

export const SERVICE_SHOP_SANDBOX = WORKSPACE_QUICKSTART_KEYS.service;

export { agentPilotPlans as DEVELOPER_WORKSPACE_OFFERS } from "@/modules/enterprise-billing/domain/agent-pilot-plans";
