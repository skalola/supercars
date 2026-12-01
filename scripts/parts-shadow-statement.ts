import { prisma } from "@/lib/prisma";
import { PARTS_SHADOW_RATE, partsShadowStatement } from "@/modules/enterprise-billing/domain/parts-shadow-billing";

async function main() {
  const [organizationId, month, setupFlag, ...extra] = process.argv.slice(2);
  if (!organizationId || !month || !/^20\d{2}-(?:0[1-9]|1[0-2])$/.test(month)
    || (setupFlag !== undefined && setupFlag !== "--include-setup") || extra.length) {
    throw new Error("Usage: tsx scripts/parts-shadow-statement.ts ORGANIZATION_ID YYYY-MM [--include-setup]");
  }
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const scope = { organizationId, environment: "live", operation: "parts.enquiry.execute", completedAt: { gte: start, lt: end } };
  const { rows, waivedRuns } = await prisma.$transaction(async (tx) => {
    const rows = await tx.enterprisePartsShadowSettlement.groupBy({
      by: ["rateVersion", "disposition"],
      orderBy: [{ rateVersion: "asc" }, { disposition: "asc" }],
      where: { ...scope, waiver: null },
      _count: { _all: true },
      _sum: { inputTokens: true, outputTokens: true, deterministicTurns: true },
    });
    const waivedRuns = await tx.enterprisePartsShadowWaiver.count({ where: { settlement: scope } });
    return { rows, waivedRuns };
  }, { isolationLevel: "RepeatableRead" });
  if (rows.some(({ rateVersion }) => rateVersion !== PARTS_SHADOW_RATE.version)) {
    throw new Error("This statement tool only supports one draft rate version. Reconcile other rate versions separately.");
  }
  const usage = rows.reduce((total, row) => ({
    input: total.input + BigInt(row._sum.inputTokens ?? 0),
    output: total.output + BigInt(row._sum.outputTokens ?? 0),
    deterministic: total.deterministic + BigInt(row._sum.deterministicTurns ?? 0),
  }), { input: BigInt(0), output: BigInt(0), deterministic: BigInt(0) });
  const hasSettlements = rows.length > 0 || waivedRuns > 0;
  const statement = hasSettlements ? partsShadowStatement(usage, setupFlag === "--include-setup") : null;
  console.log(JSON.stringify({
    organizationId, month, mode: "SHADOW", statement, waivedRuns,
    recorded: rows.map(({ disposition, _count }) => ({ disposition, runs: _count._all })),
    ...(hasSettlements ? {} : { note: "No eligible shadow settlements were recorded for this period." }),
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Statement unavailable");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
