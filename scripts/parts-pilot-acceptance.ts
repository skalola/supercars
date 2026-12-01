import { readFile } from "node:fs/promises";
import { partsPilotManifest, runPartsPilotAcceptance } from "./lib/parts-pilot-acceptance";

async function main() {
  const [manifestPath, executionId, ...extra] = process.argv.slice(2);
  const credential = process.env.SUPERCARDASH_API_KEY;
  const revision = process.env.SUPERCARDASH_DATASET_REVISION;
  if (!manifestPath || !executionId || extra.length || !credential || !revision) {
    throw new Error("Usage: tsx scripts/parts-pilot-acceptance.ts MANIFEST EXECUTION_ID with server credentials and revision configured.");
  }
  const contents = await readFile(manifestPath, "utf8");
  const parsed = partsPilotManifest.safeParse(JSON.parse(contents));
  if (!parsed.success) {
    const fields = parsed.error.issues.map(({ path }) => path.join(".") || "manifest");
    throw new Error(`Invalid pilot manifest fields: ${fields.join(", ")}.`);
  }
  const report = await runPartsPilotAcceptance(parsed.data, {
    origin: process.env.SUPERCARDASH_PILOT_ORIGIN ?? "https://supercardash.com", credential, revision, executionId,
  });
  console.log(JSON.stringify(report, null, 2));
  if (report.passingScenarios !== report.requestedScenarios || report.unsupportedPositiveTurns) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof SyntaxError ? "The pilot manifest is not valid JSON." : error instanceof Error ? error.message : "Pilot execution failed.");
  process.exitCode = 1;
});
