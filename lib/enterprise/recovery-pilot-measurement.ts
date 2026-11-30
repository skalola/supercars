import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { buildControlledPilotComparison, type PilotOutcome } from "@/modules/demand-recovery/domain/pilot-measurement";

export async function recordRecoveryOutcome(input: { organizationId: string; recoveryCaseId: string; actorUserId: string; outcome: PilotOutcome; occurredAt: Date; evidenceReference: string | null; revenueMinor: number | null; contributionMinor: number | null; currency: string | null }) {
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
  outcomesRecorded: bigint; purchased: bigint; installed: bigint; returned: bigint; incorrectFitment: bigint; unresolved: bigint; attributedRevenue: unknown;
  decisionsRecorded: bigint; averageReviewMinutes: unknown;
  baselineCases: bigint; assistedCases: bigint; baselineOutcomes: bigint; assistedOutcomes: bigint;
  baselinePurchased: bigint; assistedPurchased: bigint; baselineInstalled: bigint; assistedInstalled: bigint;
  baselineReturned: bigint; assistedReturned: bigint; baselineIncorrectFitment: bigint; assistedIncorrectFitment: bigint; contribution: unknown;
  protocolId: string | null; protocolStatus: string; minimumCompletedOutcomes: number;
};

export async function getRecoveryPilotMetrics(organizationId: string, days: number, now = new Date()) {
  const since = new Date(now.getTime() - days * 86_400_000);
  const [row] = await prisma.$queryRaw<MetricsRow[]>(Prisma.sql`
    WITH pilot_protocol AS (
      SELECT MAX(id) AS "protocolId", COALESCE(MAX(status), 'NOT_CONFIGURED') AS "protocolStatus",
        COALESCE(MAX("minimumCompletedOutcomes"), 30)::int AS "minimumCompletedOutcomes"
      FROM "EnterpriseRecoveryPilotProtocol" WHERE "organizationId" = ${organizationId}
    ), case_metrics AS (
      SELECT COUNT(*)::bigint AS "casesCreated",
        COUNT(*) FILTER (WHERE status = 'READY_FOR_APPROVAL')::bigint AS "readyForApproval",
        COUNT(*) FILTER (WHERE status = 'APPROVED')::bigint AS approved,
        COUNT(*) FILTER (WHERE status = 'REJECTED')::bigint AS rejected,
        COUNT(*) FILTER (WHERE "pilotCohort" = 'BASELINE' AND "pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol))::bigint AS "baselineCases",
        COUNT(*) FILTER (WHERE "pilotCohort" = 'ASSISTED' AND "pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol))::bigint AS "assistedCases"
      FROM "EnterpriseRecoveryCase" WHERE "organizationId" = ${organizationId} AND "createdAt" >= ${since}
    ), outcome_metrics AS (
      SELECT COUNT(*)::bigint AS "outcomesRecorded",
        COUNT(*) FILTER (WHERE outcome = 'PURCHASED')::bigint AS purchased,
        COUNT(*) FILTER (WHERE outcome = 'INSTALLED')::bigint AS installed,
        COUNT(*) FILTER (WHERE outcome = 'RETURNED')::bigint AS returned,
        COUNT(*) FILTER (WHERE outcome = 'INCORRECT_FITMENT')::bigint AS "incorrectFitment",
        COUNT(*) FILTER (WHERE outcome = 'UNRESOLVED')::bigint AS unresolved,
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'BASELINE' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol))::bigint AS "baselineOutcomes",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'ASSISTED' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol))::bigint AS "assistedOutcomes",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'BASELINE' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'PURCHASED')::bigint AS "baselinePurchased",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'ASSISTED' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'PURCHASED')::bigint AS "assistedPurchased",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'BASELINE' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'INSTALLED')::bigint AS "baselineInstalled",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'ASSISTED' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'INSTALLED')::bigint AS "assistedInstalled",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'BASELINE' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'RETURNED')::bigint AS "baselineReturned",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'ASSISTED' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'RETURNED')::bigint AS "assistedReturned",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'BASELINE' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'INCORRECT_FITMENT')::bigint AS "baselineIncorrectFitment",
        COUNT(*) FILTER (WHERE c."pilotCohort" = 'ASSISTED' AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol) AND o.outcome = 'INCORRECT_FITMENT')::bigint AS "assistedIncorrectFitment"
      FROM "EnterpriseRecoveryOutcome" o JOIN "EnterpriseRecoveryCase" c ON c.id = o."recoveryCaseId"
      WHERE o."organizationId" = ${organizationId} AND o."occurredAt" >= ${since} AND c."createdAt" >= ${since}
    ), decision_metrics AS (
      SELECT COUNT(*)::bigint AS "decisionsRecorded",
        AVG(EXTRACT(EPOCH FROM (a."occurredAt" - c."createdAt")) / 60.0) AS "averageReviewMinutes"
      FROM "EnterpriseRecoveryApproval" a JOIN "EnterpriseRecoveryCase" c ON c.id = a."recoveryCaseId"
      WHERE a."organizationId" = ${organizationId} AND a."occurredAt" >= ${since} AND c."createdAt" >= ${since}
    ), revenue AS (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('currency', currency, 'amountMinor', amount)), '[]'::jsonb) AS totals
      FROM (SELECT currency, SUM("revenueMinor")::bigint AS amount FROM "EnterpriseRecoveryOutcome"
        WHERE "organizationId" = ${organizationId} AND "occurredAt" >= ${since} AND outcome = 'PURCHASED' AND "revenueMinor" IS NOT NULL
        GROUP BY currency ORDER BY currency) grouped
    ), contribution AS (
      SELECT COALESCE(jsonb_agg(jsonb_build_object('cohort', "pilotCohort", 'currency', currency, 'amountMinor', amount)), '[]'::jsonb) AS totals
      FROM (SELECT c."pilotCohort", o.currency, SUM(o."contributionMinor")::bigint AS amount
        FROM "EnterpriseRecoveryOutcome" o JOIN "EnterpriseRecoveryCase" c ON c.id = o."recoveryCaseId"
        WHERE o."organizationId" = ${organizationId} AND o."occurredAt" >= ${since} AND o.outcome = 'PURCHASED'
          AND c."createdAt" >= ${since} AND o."contributionMinor" IS NOT NULL AND c."pilotCohort" IN ('BASELINE', 'ASSISTED')
          AND c."pilotProtocolId" = (SELECT "protocolId" FROM pilot_protocol)
        GROUP BY c."pilotCohort", o.currency ORDER BY c."pilotCohort", o.currency) grouped
    )
    SELECT pilot_protocol.*, case_metrics.*, outcome_metrics.*, decision_metrics.*, revenue.totals AS "attributedRevenue", contribution.totals AS contribution FROM pilot_protocol, case_metrics, outcome_metrics, decision_metrics, revenue, contribution
  `);
  const controlledComparison = buildControlledPilotComparison({
    protocolStatus: row.protocolStatus, minimumCompletedOutcomes: Number(row.minimumCompletedOutcomes),
    baselineCases: Number(row.baselineCases), assistedCases: Number(row.assistedCases), baselineOutcomes: Number(row.baselineOutcomes), assistedOutcomes: Number(row.assistedOutcomes),
    baselinePurchased: Number(row.baselinePurchased), assistedPurchased: Number(row.assistedPurchased), baselineInstalled: Number(row.baselineInstalled), assistedInstalled: Number(row.assistedInstalled),
    baselineReturned: Number(row.baselineReturned), assistedReturned: Number(row.assistedReturned), baselineIncorrectFitment: Number(row.baselineIncorrectFitment), assistedIncorrectFitment: Number(row.assistedIncorrectFitment), contribution: normalizeContribution(row.contribution),
  });
  return {
    periodDays: days, generatedAt: now.toISOString(), casesCreated: Number(row.casesCreated), readyForApproval: Number(row.readyForApproval),
    approved: Number(row.approved), rejected: Number(row.rejected), decisionsRecorded: Number(row.decisionsRecorded), averageReviewMinutes: nullableNumber(row.averageReviewMinutes),
    outcomesRecorded: Number(row.outcomesRecorded), purchased: Number(row.purchased), installed: Number(row.installed), returned: Number(row.returned), incorrectFitment: Number(row.incorrectFitment),
    unresolved: Number(row.unresolved), observedFitmentSuccessRate: ratio(Number(row.installed), Number(row.installed) + Number(row.incorrectFitment)), attributedRevenue: normalizeRevenue(row.attributedRevenue), controlledComparison, attribution: "PARTNER_REPORTED", externalExecution: "BLOCKED",
  };
}

function ratio(numerator: number, denominator: number) {
  return denominator > 0 ? numerator / denominator : null;
}

function nullableNumber(value: unknown) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeContribution(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => item && typeof item === "object"
    && (item as { cohort?: unknown }).cohort !== undefined
    && typeof (item as { currency?: unknown }).currency === "string"
    ? [{ cohort: String((item as { cohort: unknown }).cohort), currency: (item as { currency: string }).currency, amountMinor: Number((item as { amountMinor?: unknown }).amountMinor) || 0 }] : []);
}

function normalizeRevenue(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => item && typeof item === "object" && typeof (item as { currency?: unknown }).currency === "string"
    ? [{ currency: (item as { currency: string }).currency, amountMinor: Number((item as { amountMinor?: unknown }).amountMinor) || 0 }] : []);
}
