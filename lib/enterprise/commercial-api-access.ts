import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { verifyEnterpriseApiSecret } from "@/lib/enterprise/api-credentials";
import { prismaEnterpriseApiClientRepository } from "@/lib/enterprise/prisma-control-plane";
import type { EnterprisePrincipal } from "@/modules/enterprise/domain/api-client";
import { evaluateEnterpriseCommercialAccess } from "@/modules/enterprise/domain/commercial-access";
import type { EnterpriseUsageRepository } from "@/modules/enterprise/application/authorize-commercial-request";
import { SANDBOX_MAX_REQUESTS_PER_WINDOW, SANDBOX_MIN_WINDOW_SECONDS } from "@/modules/enterprise/domain/sandbox-policy";

export const enterpriseCommercialClients = prismaEnterpriseApiClientRepository;
export const enterpriseCommercialSecretVerifier = verifyEnterpriseApiSecret;

const reserveUsage = (principal: EnterprisePrincipal, operation: string, now: Date) => reserveEnterpriseUsage(prisma, principal, operation, now);

export const prismaEnterpriseUsageRepository: EnterpriseUsageRepository = { reserve: reserveUsage };

type UsageStore = Pick<Prisma.TransactionClient, "enterpriseEntitlement" | "enterpriseQuotaPolicy" | "$queryRaw">;

type ReviewReceipt = { keyHash: string; inputHash: string };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");

export function engineeringReviewUsage(key: string, payload: unknown): EnterpriseUsageRepository {
  const receipt = { keyHash: digest(key), inputHash: digest(JSON.stringify(payload)) };
  return { reserve: (principal, operation, now) => prisma.$transaction(async tx => {
    // A concurrent retry must see both the committed unit and its receipt, or neither.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${principal.id + ":" + receipt.keyHash}, 0))`;
    return reserveEnterpriseUsage(tx, principal, operation, now, receipt);
  }) };
}

export async function reserveEnterpriseUsage(
  store: UsageStore,
  principal: EnterprisePrincipal,
  operation: string,
  now: Date,
  receipt?: ReviewReceipt,
): ReturnType<EnterpriseUsageRepository["reserve"]> {
  const [entitlementRow, quotaRow] = await Promise.all([
    store.enterpriseEntitlement.findUnique({
      where: { organizationId_environment_operation: {
        organizationId: principal.tenantId,
        environment: principal.environment,
        operation,
      } },
      select: { organizationId: true, environment: true, operation: true, status: true, startsAt: true, endsAt: true },
    }),
    store.enterpriseQuotaPolicy.findUnique({
      where: { organizationId_environment_operation: {
        organizationId: principal.tenantId,
        environment: principal.environment,
        operation,
      } },
      select: { organizationId: true, environment: true, operation: true, status: true, windowSeconds: true, requestLimit: true },
    }),
  ]);
  const entitlement = entitlementRow && validEntitlementStatus(entitlementRow.status)
    ? { ...entitlementRow, environment: principal.environment, status: entitlementRow.status }
    : null;
  const quota = quotaRow && validQuotaStatus(quotaRow.status)
    ? {
        ...quotaRow,
        environment: principal.environment,
        status: quotaRow.status,
        windowSeconds: principal.environment === "test"
          ? Math.max(quotaRow.windowSeconds, SANDBOX_MIN_WINDOW_SECONDS)
          : quotaRow.windowSeconds,
        requestLimit: principal.environment === "test"
          ? Math.min(quotaRow.requestLimit, SANDBOX_MAX_REQUESTS_PER_WINDOW)
          : quotaRow.requestLimit,
      }
    : null;
  const access = evaluateEnterpriseCommercialAccess({
    organizationId: principal.tenantId,
    environment: principal.environment,
    operation,
    entitlement,
    quota,
    currentUsage: 0,
    now,
  });
  if (!access.allowed) return access;

  const windowSeconds = quota!.windowSeconds;
  const bucketMillis = windowSeconds * 1000;
  const bucketStart = new Date(Math.floor(now.getTime() / bucketMillis) * bucketMillis);
  const resetsAt = new Date(bucketStart.getTime() + bucketMillis);
  if (receipt) {
    const [prior] = await store.$queryRaw<Array<{ inputHash: string; used: number }>>`
      SELECT r."inputHash", coalesce(b."requestCount", 0) AS used FROM "EnterpriseReviewUsageReceipt" r
      LEFT JOIN "EnterpriseUsageBucket" b ON b."organizationId" = ${principal.tenantId}
        AND b.environment = ${principal.environment} AND b.operation = ${operation} AND b."bucketStart" = ${bucketStart}
      WHERE r."credentialId" = ${principal.id} AND r."keyHash" = ${receipt.keyHash}`;
    if (prior) {
      if (prior.inputHash !== receipt.inputHash) return { allowed: false, code: "IDEMPOTENCY_KEY_REUSED" };
      return { allowed: true, remaining: Math.max(0, quota!.requestLimit - prior.used), units: 0, resetsAt };
    }
  }
  const rows = await store.$queryRaw<Array<{ requestCount: number }>>(Prisma.sql`
    INSERT INTO "EnterpriseUsageBucket"
      ("id", "organizationId", "environment", "operation", "bucketStart", "requestCount", "createdAt", "updatedAt")
    VALUES
      (${crypto.randomUUID()}, ${principal.tenantId}, ${principal.environment}, ${operation}, ${bucketStart}, 1, NOW(), NOW())
    ON CONFLICT ("organizationId", "environment", "operation", "bucketStart")
    DO UPDATE SET "requestCount" = "EnterpriseUsageBucket"."requestCount" + 1, "updatedAt" = NOW()
    WHERE "EnterpriseUsageBucket"."requestCount" < ${quota!.requestLimit}
    RETURNING "requestCount"
  `);
  if (rows.length === 0) return { allowed: false, code: "QUOTA_EXCEEDED" };
  if (receipt) await store.$queryRaw`
    INSERT INTO "EnterpriseReviewUsageReceipt" ("credentialId", "keyHash", "inputHash")
    VALUES (${principal.id}, ${receipt.keyHash}, ${receipt.inputHash})`;
  return {
    allowed: true,
    remaining: quota!.requestLimit - rows[0].requestCount,
    resetsAt,
  };
}

export async function recordEnterpriseAudit(input: {
  requestId: string;
  principal: EnterprisePrincipal | null;
  method: string;
  route: string;
  resource: string;
  requiredScope: string;
  outcome: "ALLOWED" | "DENIED" | "RATE_LIMITED" | "ERROR";
  status: number;
}) {
  try {
    await prisma.enterpriseAuditEvent.create({ data: {
      requestId: input.requestId,
      organizationId: input.principal?.tenantId,
      credentialId: input.principal?.id,
      method: input.method.slice(0, 12),
      route: input.route.split("?", 1)[0].slice(0, 240),
      resource: input.resource,
      requiredScope: input.requiredScope,
      outcome: input.outcome,
      status: input.status,
    } });
  } catch (error) {
    console.error("Enterprise audit write failed", { requestId: input.requestId, error });
  }
}

function validEntitlementStatus(value: string): value is "ACTIVE" | "SUSPENDED" | "REVOKED" {
  return value === "ACTIVE" || value === "SUSPENDED" || value === "REVOKED";
}

function validQuotaStatus(value: string): value is "ACTIVE" | "SUSPENDED" {
  return value === "ACTIVE" || value === "SUSPENDED";
}
