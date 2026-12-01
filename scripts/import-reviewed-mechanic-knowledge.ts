import { readFile, stat } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { mechanicKnowledgeBundleSchema } from "@/modules/mechanic-intelligence/domain/knowledge-bundle";
import { importReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-import";

async function main() {
  const [file, mode, ...extra] = process.argv.slice(2);
  if (!file || (mode !== undefined && mode !== "--apply") || extra.length) {
    throw new Error("Usage: tsx scripts/import-reviewed-mechanic-knowledge.ts REVIEWED_BUNDLE_JSON [--apply]");
  }
  if ((await stat(file)).size > 256_000) throw new Error("Reviewed bundles must be under 256 KB.");
  const bundle = mechanicKnowledgeBundleSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!bundle.success) throw new Error(`Invalid bundle fields: ${bundle.error.issues.map(({ path }) => path.join(".")).join(", ")}.`);
  const report = mode === "--apply" ? await importReviewedMechanicKnowledge(prisma, bundle.data)
    : { mode: "PREVIEW", source: bundle.data.source.code, ruleCount: bundle.data.rules.length };
  console.log(JSON.stringify(report, null, 2));
}
main().catch((error) => {
  console.error(error instanceof SyntaxError ? "Supply a valid JSON bundle." : error instanceof Error ? error.message : "Reviewed knowledge import failed.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
