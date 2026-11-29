import type { EnterpriseEnvironment } from "./api-client";

export type EnterpriseEntitlementView = {
  organizationId: string;
  environment: EnterpriseEnvironment;
  operation: string;
  status: "ACTIVE" | "SUSPENDED" | "REVOKED";
  startsAt: Date;
  endsAt: Date | null;
};

export type EnterpriseQuotaView = {
  organizationId: string;
  environment: EnterpriseEnvironment;
  operation: string;
  status: "ACTIVE" | "SUSPENDED";
  windowSeconds: number;
  requestLimit: number;
};

export type EnterpriseVehicleGrantView = {
  organizationId: string;
  vehicleId: string;
  purpose: string;
  status: "ACTIVE" | "REVOKED";
  expiresAt: Date | null;
};

export function evaluateEnterpriseCommercialAccess({
  organizationId,
  environment,
  operation,
  entitlement,
  quota,
  currentUsage,
  now = new Date(),
}: {
  organizationId: string;
  environment: EnterpriseEnvironment;
  operation: string;
  entitlement: EnterpriseEntitlementView | null;
  quota: EnterpriseQuotaView | null;
  currentUsage: number;
  now?: Date;
}) {
  if (
    !entitlement
    || entitlement.organizationId !== organizationId
    || entitlement.environment !== environment
    || entitlement.operation !== operation
    || entitlement.status !== "ACTIVE"
    || entitlement.startsAt > now
    || (entitlement.endsAt !== null && entitlement.endsAt <= now)
  ) return { allowed: false, code: "NOT_ENTITLED" } as const;

  if (
    !quota
    || quota.organizationId !== organizationId
    || quota.environment !== environment
    || quota.operation !== operation
    || quota.status !== "ACTIVE"
    || !Number.isInteger(quota.windowSeconds)
    || quota.windowSeconds < 1
    || !Number.isInteger(quota.requestLimit)
    || quota.requestLimit < 1
  ) return { allowed: false, code: "QUOTA_UNAVAILABLE" } as const;

  if (!Number.isInteger(currentUsage) || currentUsage < 0 || currentUsage >= quota.requestLimit) {
    return { allowed: false, code: "QUOTA_EXCEEDED" } as const;
  }
  return { allowed: true, remaining: quota.requestLimit - currentUsage - 1 } as const;
}

export function canUseEnterpriseVehicleGrant({
  grant,
  organizationId,
  vehicleId,
  purpose,
  now = new Date(),
}: {
  grant: EnterpriseVehicleGrantView | null;
  organizationId: string;
  vehicleId: string;
  purpose: string;
  now?: Date;
}) {
  return Boolean(
    grant
    && grant.organizationId === organizationId
    && grant.vehicleId === vehicleId
    && grant.purpose === purpose
    && grant.status === "ACTIVE"
    && (grant.expiresAt === null || grant.expiresAt > now),
  );
}
