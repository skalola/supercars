import { prisma } from "@/lib/prisma";
import { partsBillingMonth, readPartsShadowReport } from "@/modules/enterprise-billing/infrastructure/parts-shadow-report";

async function main() {
  const [organizationId, monthArgument, setupFlag, ...extra] = process.argv.slice(2);
  const month = partsBillingMonth(monthArgument);
  if (!organizationId || !month || (setupFlag !== undefined && setupFlag !== "--include-setup") || extra.length) {
    throw new Error("Usage: tsx scripts/parts-shadow-statement.ts ORGANIZATION_ID YYYY-MM [--include-setup]");
  }
  const report = await readPartsShadowReport(prisma, organizationId, month, { includeSetup: setupFlag === "--include-setup" });
  if (report.unsupportedRates) throw new Error("Reconcile unsupported draft rate versions separately.");
  console.log(JSON.stringify({
    organizationId: report.organizationId, month: report.month, mode: report.mode, statement: report.statement,
    waivedRuns: report.waivedRuns, recorded: report.recorded,
    ...(report.statement ? {} : { note: "No eligible shadow settlements were recorded for this period." }),
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Statement unavailable");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
