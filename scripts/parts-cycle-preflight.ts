import { readFile } from "node:fs/promises";
import { cycleApprovalSchema, rehearsePartsCycle } from "./lib/parts-cycle-preflight";

async function main() {
  const [approvalPath, shadowPath, acceptancePath, ...extra] = process.argv.slice(2);
  if (!approvalPath || !shadowPath || !acceptancePath || extra.length) {
    throw new Error("Usage: tsx scripts/parts-cycle-preflight.ts PRIVATE_APPROVAL_JSON SHADOW_STATEMENT_JSON ACCEPTANCE_REPORT_JSON");
  }
  const [approvalFile, shadowFile, acceptanceFile] = await Promise.all(
    [approvalPath, shadowPath, acceptancePath].map((path) => readFile(path, "utf8")),
  );
  const approval = cycleApprovalSchema.safeParse(JSON.parse(approvalFile));
  if (!approval.success) {
    const fields = approval.error.issues.map(({ path }) => path.join(".") || "approval");
    throw new Error(`Invalid approval fields: ${fields.join(", ")}.`);
  }
  const report = rehearsePartsCycle(approval.data, shadowFile, acceptanceFile);
  console.log(JSON.stringify(report, null, 2));
  if (!report.readyForReview) process.exitCode = 1;
}

main().catch((error) => {
  if (error instanceof SyntaxError) console.error("Supply valid JSON for all inputs.");
  else if (error instanceof Error && error.name === "ZodError") console.error("The shadow statement or acceptance report format is invalid.");
  else if (error instanceof Error) console.error(error.message);
  else console.error("Preflight could not complete.");
  process.exitCode = 1;
});
