import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { PilotOutcome } from "@/modules/demand-recovery/domain/pilot-measurement";

export async function recordRecoveryOutcome(input: { organizationId: string; recoveryCaseId: string; actorUserId: string; outcome: PilotOutcome; occurredAt: Date; evidenceReference: string | null; revenueMinor: number | null; currency: string | null }) {
  return prisma.$transaction(async (tx) => {
    const recoveryCase = await tx.enterpriseRecoveryCase.findFirst({ where: { id: input.recoveryCaseId, organizationId: input.organizationId }, select: { id: true, status: true } });
    if (!recoveryCase) throw Object.assign(new Error("Recovery case not found."), { code: "CASE_NOT_FOUND" });
    if (recoveryCase.status !== "APPROVED") throw Object.assign(new Error("Only approved cases accept pilot outcomes."), { code: "CASE_NOT_APPROVED" });
    const outcome = await tx.enterpriseRecoveryOutcome.create({ data: input, select: { id: true, outcome: true, occurredAt: true, recordedAt: true } });
    await tx.enterpriseAuditEvent.create({
      data: {
        organizationId: input.organizationId, actorUserId: input.actorUserId, method: "POST",
        route: `/api/account/enterprise-recovery-cases/${input.recoveryCaseId}/outcome`, resource: "RECOVERY_CASE_OUTCOME",
        requiredScope: "recovery-case:measure", outcome: "RECORDED", status: 201,
        context: { recoveryCaseId: input.recoveryCaseId, outcomeId: outcome.id, outcome: input.outcome, externalExecution: "BLOCKED" },
      }, select: { id: true },
    });
    return outcome;
  });
}

type MetricsRow = {
  casesCreated: bigint; readyForApproval: bigint; approved: bigint; rejected: bigint;
  outcomesRecorded: bigint; purchased: bigint; unresolved: bigint; attributedRevenue: unknown;
};

export async function getRecoveryPilotMetrics(organizationId: string, days: number, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  const [row] = await prisma.$queryRaw<MetricsRow[]>(Prisma.sql`
    WITH case_metrics AS (
      SELECT COUNT(*)::bigint AS "casesCreated",
        COUNT(*) FILTER (WHERE status = 'READY_FOR_APPROVAL')::bigint AS "readyForApproval",
        COUNT(*) FILTER (WHERE status = 'APPROVED')::bigint AS approved,
        COUNT(*) FILTER (WHERE status = 'REJECTED')::bigint AS rejected
      FROM "EnterpriseRecoveryCase" WHERE "organizationId" = ${organizationId} AND "createdAt" >= ${since}
    ), outcome_metrics AS (
      SELECT COUNT(*)::bigint AS "outcomesRecorded",
        COUNT(*) FILTER (WHERE outcome = 'PURCHASED')::bigint AS purchased,
        COUNT(*) FILTER (WHERE outcome = 'UNRESOLVED')::bigint AS unresolved
      FROM "EnterpriseRecoveryOutcome" WHERE "organizationId" = ${organizationId} AND "occurredAt" >= ${since}
    ), revenue AS (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('currency', currency, 'amountMinor', amount)), '[]'::jsonb) AS totals
      FROM (SELECT currency, SUM("revenueMinor")::bigint AS amount FROM "EnterpriseRecoveryOutcome"
        WHERE "organizationId" = ${organizationId} AND "occurredAt" >= ${since} AND outcome = 'PURCHASED' AND "revenueMinor" IS NOT NULL
        GROUP BY currency ORDER BY currency) grouped
    )
    SELECT case_metrics.*, outcome_metrics.*, revenue.totals AS "attributedRevenue" FROM case_metrics, outcome_metrics, revenue
  `);
  return {
    periodDays: days, generatedAt: now.toISOString(), casesCreated: Number(row.casesCreated), readyForApproval: Number(row.readyForApproval),
    approved: Number(row.approved), rejected: Number(row.rejected), outcomesRecorded: Number(row.outcomesRecorded), purchased: Number(row.purchased),
    unresolved: Number(row.unresolved), attributedRevenue: normalizeRevenue(row.attributedRevenue), attribution: "PARTNER_REPORTED", externalExecution: "BLOCKED",
  };
}

function normalizeRevenue(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => item && typeof item === "object" && typeof (item as { currency?: unknown }).currency === "string"
    ? [{ currency: (item as { currency: string }).currency, amountMinor: Number((item as { amountMinor?: unknown }).amountMinor) || 0 }] : []);
}
