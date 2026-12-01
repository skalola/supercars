import "server-only";
import type { Prisma } from "@prisma/client";
import { classifyPartsShadowUsage, PARTS_SHADOW_RATE } from "@/modules/enterprise-billing/domain/parts-shadow-billing";

type Scope = { organizationId: string; credential?: { id: string; environment: "test" | "live" } };
type SettlementRun = Parameters<typeof classifyPartsShadowUsage>[0] & {
  id: string; organizationId: string; actorCredentialId: string | null; shadowRateVersion: string | null; completedAt: Date | null;
};

export function admittedPartsShadowRate(scope: Scope) {
  if (scope.credential?.environment !== "live") return undefined;
  const organizations = process.env.PARTS_SHADOW_BILLING_ORGANIZATIONS?.split(",").map((value) => value.trim());
  return organizations?.includes(scope.organizationId) ? PARTS_SHADOW_RATE.version : undefined;
}

export async function settlePartsShadowUsage(tx: Prisma.TransactionClient, run: SettlementRun, scope: Scope, usageKnown: boolean) {
  if (!run.shadowRateVersion || !run.completedAt || run.organizationId !== scope.organizationId
    || scope.credential?.environment !== "live" || run.actorCredentialId !== scope.credential.id
    || !["COMPLETED", "FAILED", "CANCELLED"].includes(run.status)) return;
  await tx.enterprisePartsShadowSettlement.createMany({
    data: [{
      runId: run.id, organizationId: run.organizationId, credentialId: scope.credential.id,
      environment: scope.credential.environment, operation: "parts.enquiry.execute", rateVersion: run.shadowRateVersion,
      completedAt: run.completedAt, ...classifyPartsShadowUsage(run, usageKnown),
    }],
    skipDuplicates: true,
  });
}

export async function expireInterruptedPartsRuns(tx: Prisma.TransactionClient, now: Date) {
  const cutoff = new Date(now.getTime() - 120_000);
  await tx.$executeRaw`
    WITH expired AS (
      UPDATE "EnterpriseRecoveryAgentRun"
      SET "status" = 'FAILED', "lastErrorCode" = 'RUN_INTERRUPTED', "completedAt" = ${now}, "updatedAt" = ${now}
      WHERE "provider" = 'GROQ' AND "status" IN ('RUNNING', 'CANCEL_REQUESTED') AND "updatedAt" < ${cutoff}
      RETURNING "id", "organizationId", "actorCredentialId", "shadowRateVersion"
    )
    INSERT INTO "EnterprisePartsShadowSettlement"
      ("runId", "organizationId", "credentialId", "environment", "operation", "rateVersion",
        "disposition", "inputTokens", "outputTokens", "deterministicTurns", "completedAt")
    SELECT "id", "organizationId", "actorCredentialId", 'live', 'parts.enquiry.execute', "shadowRateVersion",
      'WAIVED', 0, 0, 0, ${now}
    FROM expired WHERE "shadowRateVersion" IS NOT NULL AND "actorCredentialId" IS NOT NULL
    ON CONFLICT ("runId") DO NOTHING
  `;
}
