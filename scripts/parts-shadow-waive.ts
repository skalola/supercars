import { prisma } from "@/lib/prisma";
import { waivePartsShadowSettlement } from "@/modules/enterprise-billing/infrastructure/parts-shadow-waiver";

async function main() {
  const [organizationId, runId, operator, reason, ...extra] = process.argv.slice(2);
  if (!organizationId || !runId || !operator || !reason || extra.length) {
    throw new Error("Usage: tsx scripts/parts-shadow-waive.ts ORGANIZATION_ID RUN_ID OPERATOR REASON");
  }
  const waiver = await waivePartsShadowSettlement(prisma, { organizationId, runId, operator, reason });
  console.log(JSON.stringify({ mode: "SHADOW", ...waiver }));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Shadow waiver unavailable");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
