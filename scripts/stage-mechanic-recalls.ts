import { prisma } from "@/lib/prisma";
import { stageNhtsaCampaignReferences } from "@/modules/mechanic-intelligence/infrastructure/recall-staging";

async function main() {
  const [make, model, year, mode, ...extra] = process.argv.slice(2);
  if (!make || !model || !year || !/^\d{4}$/.test(year) || (mode !== undefined && mode !== "--apply") || extra.length) {
    throw new Error("Usage: tsx scripts/stage-mechanic-recalls.ts MAKE MODEL YEAR [--apply]");
  }
  const report = await stageNhtsaCampaignReferences({ make, model, year: Number(year) }, { db: mode === "--apply" ? prisma : undefined });
  console.log(JSON.stringify(report, null, 2));
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Recall reference staging failed.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
