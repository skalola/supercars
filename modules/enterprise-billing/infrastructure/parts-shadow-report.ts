import type { Prisma, PrismaClient } from "@prisma/client";
import { PARTS_SHADOW_RATE, partsShadowStatement } from "../domain/parts-shadow-billing";

export function partsBillingMonth(value: unknown) {
  return typeof value === "string" && /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(value) ? value : null;
}

export function currentPartsBillingMonth() {
  return new Date().toISOString().slice(0, 7);
}

function scopedMonth(organizationId: string, month: string) {
  if (!partsBillingMonth(month)) throw new Error("Choose a valid UTC billing month.");
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { organizationId, environment: "live", operation: "parts.enquiry.execute", completedAt: { gte: start, lt: end } };
}

export function readPartsShadowReport(db: PrismaClient, organizationId: string, month: string, options: {
  includeSetup?: boolean;
  detail?: { runId?: string; exceptions?: boolean };
} = {}) {
  const scope = scopedMonth(organizationId, month);
  const read = async (tx: Prisma.TransactionClient) => {
    const rows = await tx.$queryRaw<UsageGroup[]>`
      SELECT s."rateVersion", s."disposition", w."runId" IS NOT NULL AS "waived",
        COUNT(*) AS "runs", SUM(s."inputTokens") AS "input",
        SUM(s."outputTokens") AS "output", SUM(s."deterministicTurns") AS "deterministic"
      FROM "EnterprisePartsShadowSettlement" s
      LEFT JOIN "EnterprisePartsShadowWaiver" w ON w."runId" = s."runId"
      WHERE s."organizationId" = ${scope.organizationId} AND s."environment" = ${scope.environment}
        AND s."operation" = ${scope.operation}
        AND s."completedAt" >= ${scope.completedAt.gte} AND s."completedAt" < ${scope.completedAt.lt}
      GROUP BY s."rateVersion", s."disposition", w."runId" IS NOT NULL
      ORDER BY s."rateVersion", s."disposition"
    `;
    const unwaivedRows = rows.filter((row) => !row.waived);
    const waivedRuns = rows.reduce((count, row) => count + (row.waived ? Number(row.runs) : 0), 0);
    const usage = unwaivedRows.reduce((total, row) => ({
      input: total.input + row.input,
      output: total.output + row.output,
      deterministic: total.deterministic + row.deterministic,
    }), { input: BigInt(0), output: BigInt(0), deterministic: BigInt(0) });
    const unsupportedRates = rows.some(({ rateVersion }) => rateVersion !== PARTS_SHADOW_RATE.version);
    const hasSettlements = rows.length > 0;
    const entries = options.detail ? await tx.enterprisePartsShadowSettlement.findMany({
      where: {
        ...scope, ...(options.detail.runId ? { runId: options.detail.runId } : {}),
        ...(options.detail.exceptions ? { OR: [{ disposition: { in: ["WAIVED", "UNKNOWN_USAGE"] } }, { waiver: { isNot: null } }] } : {}),
      },
      orderBy: [{ completedAt: "desc" }, { runId: "desc" }],
      take: 25,
      select: { ...entryColumns, waiver: { select: { recordedAt: true, reason: true, operator: true } } },
    }) : [];
    return {
      organizationId, month, mode: "SHADOW" as const, waivedRuns, unsupportedRates,
      statement: hasSettlements && !unsupportedRates ? partsShadowStatement(usage, options.includeSetup) : null,
      recorded: unwaivedRows.map(({ disposition, runs }) => ({ disposition, runs: Number(runs) })),
      entries,
    };
  };
  return options.detail ? db.$transaction(read, { isolationLevel: "RepeatableRead" }) : read(db);
}

type UsageGroup = {
  rateVersion: string;
  disposition: string;
  waived: boolean;
  runs: bigint;
  input: bigint;
  output: bigint;
  deterministic: bigint;
};

const entryColumns = {
  runId: true, credentialId: true, completedAt: true, rateVersion: true, disposition: true,
  inputTokens: true, outputTokens: true, deterministicTurns: true,
} as const satisfies Prisma.EnterprisePartsShadowSettlementSelect;

const CSV_ROW_LIMIT = 10_000;
export async function exportPartsShadowCsv(db: PrismaClient, organizationId: string, month: string) {
  const entries = await db.enterprisePartsShadowSettlement.findMany({
    where: scopedMonth(organizationId, month),
    orderBy: [{ completedAt: "asc" }, { runId: "asc" }],
    take: CSV_ROW_LIMIT + 1,
    select: { ...entryColumns, waiver: { select: { recordedAt: true } } },
  });
  if (entries.length > CSV_ROW_LIMIT) return null;
  return [
    "run_id,credential_id,completed_at_utc,rate_version,disposition,input_tokens,output_tokens,deterministic_turns,waiver_at_utc",
    ...entries.map((row) => [
      row.runId, row.credentialId, row.completedAt.toISOString(), row.rateVersion,
      row.disposition, row.inputTokens, row.outputTokens, row.deterministicTurns, row.waiver?.recordedAt.toISOString() ?? "",
    ].map(csvCell).join(",")),
  ].join("\r\n") + "\r\n";
}

function csvCell(value: string | number) {
  if (typeof value === "number") return String(value);
  const safeValue = /^[\s]*[=+@-]|^[\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replaceAll('"', '""')}"`;
}
