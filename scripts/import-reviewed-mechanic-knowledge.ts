import { readFile, stat } from "node:fs/promises";
import { prisma } from "@/lib/prisma";
import { mechanicKnowledgeBundleSchema } from "@/modules/mechanic-intelligence/domain/knowledge-bundle";
import { importReviewedMechanicKnowledge } from "@/modules/mechanic-intelligence/infrastructure/mechanic-knowledge-import";
import { reviewedMeasurementLimitBundleSchema } from "@/modules/mechanic-intelligence/domain/reviewed-measurement-limits";
import { importReviewedMeasurementLimits } from "@/modules/mechanic-intelligence/infrastructure/mechanic-measurement-limit-import";

async function main() {
  const [file, ...flags] = process.argv.slice(2);
  if (!file || new Set(flags).size !== flags.length || flags.some((flag) => flag !== "--apply" && flag !== "--measurement-limits")) {
    throw new Error("Usage: tsx scripts/import-reviewed-mechanic-knowledge.ts REVIEWED_BUNDLE_JSON [--measurement-limits] [--apply]");
  }
  if ((await stat(file)).size > 256_000) throw new Error("Reviewed bundles must be under 256 KB.");
  const schema = flags.includes("--measurement-limits") ? reviewedMeasurementLimitBundleSchema : mechanicKnowledgeBundleSchema;
  const bundle = schema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!bundle.success) throw new Error(`Invalid bundle fields: ${bundle.error.issues.map(({ path }) => path.join(".")).join(", ")}.`);
  const apply = flags.includes("--apply");
  const report = "limits" in bundle.data
    ? apply ? await importReviewedMeasurementLimits(prisma, bundle.data)
      : { mode: "PREVIEW", source: bundle.data.source.code, limitCount: bundle.data.limits.length }
    : apply ? await importReviewedMechanicKnowledge(prisma, bundle.data)
      : { mode: "PREVIEW", source: bundle.data.source.code, ruleCount: bundle.data.rules.length };
  console.log(JSON.stringify(report, null, 2));
}
main().catch((error) => {
  console.error(error instanceof SyntaxError ? "Supply a valid JSON bundle." : error instanceof Error ? error.message : "Reviewed knowledge import failed.");
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
