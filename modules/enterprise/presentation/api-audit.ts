import type { EnterpriseResource, EnterpriseScope } from "../domain/access-scopes";

export type EnterpriseApiAuditEvent = {
  clientId: string | null;
  tenantId: string | null;
  method: string;
  route: string;
  resource: EnterpriseResource;
  requiredScope: EnterpriseScope;
  outcome: "ALLOWED" | "DENIED" | "RATE_LIMITED" | "ERROR";
  status: number;
  occurredAt: string;
};

export function createEnterpriseApiAuditEvent(
  input: Omit<EnterpriseApiAuditEvent, "method" | "route"> & {
    method: string;
    route: string;
  },
): EnterpriseApiAuditEvent {
  return {
    ...input,
    method: input.method.trim().toUpperCase().slice(0, 12),
    route: sanitizeRoute(input.route),
  };
}

function sanitizeRoute(route: string) {
  const path = route.split("?", 1)[0].trim();
  return path.startsWith("/") ? path.slice(0, 240) : "/unknown";
}
