import { readFile, stat, writeFile } from "node:fs/promises";
import { ZodError } from "zod";
import { createMechanicReviewPacket, createMechanicSignoffTemplate, mergeMechanicSignoff } from "@/modules/benchmarking/domain/mechanic-review-packet";

async function main() {
  const [command, draftPath, file, output, ...extra] = process.argv.slice(2);
  if (!draftPath || !file || extra.length || !(
    ((command === "packet" || command === "template") && output === undefined) ||
    (command === "merge" && output)
  )) {
    throw new Error("Usage: tsx scripts/mechanic-case-review.ts packet|template DRAFT OUTPUT, or merge DRAFT SIGNOFF OUTPUT");
  }
  const rawDraft = await readBounded(draftPath);
  const result = command === "packet" ? createMechanicReviewPacket(rawDraft)
    : command === "template" ? createMechanicSignoffTemplate(rawDraft)
    : mergeMechanicSignoff(rawDraft, await readBounded(file));
  await writeFile(output ?? file, JSON.stringify(result, null, 2) + "\n", { flag: "wx", mode: 0o600 });
  console.log(JSON.stringify({ command, edition: "edition" in result ? result.edition : null }));
}

async function readBounded(path: string) {
  if ((await stat(path)).size > 8_000_000) throw new Error("Inputs must be smaller than 8 MB.");
  return readFile(path, "utf8");
}

main().catch((error) => {
  if (error instanceof SyntaxError) console.error("Supply valid JSON files.");
  else if (error instanceof ZodError) {
    console.error("Review validation failed.", ...error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`));
  } else console.error(error instanceof Error ? error.message : "Case review failed.");
  process.exitCode = 1;
});
