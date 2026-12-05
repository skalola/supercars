// Evaluate free prose and constrained rationale selection against the same immutable service result.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { ConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { pressureActions } from "@/modules/mechanic-intelligence/domain/transmission-line-pressure";
import { explainVerifiedPressure, pressureExplanationPlan, pressureRationales } from "@/modules/mechanic-intelligence/application/explain-line-pressure";
import { blindReview } from "./review";
import { pilotCompletion, pilotEndpoint, pilotModelInfo } from "./pilot-model";

const key = z.array(z.strictObject({ id: z.string(), inquiry: z.string(), command: z.string().nullable(),
  gauge: z.string().nullable(), action: z.enum(pressureActions) })).min(1);
const prose = z.strictObject({ explanation: z.string().min(1).max(900) });
const common = "Explain why the verified next check follows from the reported evidence, in language a technician can use. Preserve the meaning and units of the readings and their operating conditions. Use only the supplied facts. Do not diagnose a component or prescribe new procedures.";
const arms = {
  prose: { instructions: common + " Write one or two sentences.", schema: z.toJSONSchema(prose, { target: "draft-7" }) },
  selection: { instructions: common + " Select the single rationale that explains the verified action. Rationale meanings: " + JSON.stringify(pressureRationales),
    schema: z.toJSONSchema(pressureExplanationPlan, { target: "draft-7" }) },
};
const readingText = (r?: { value: number; unit: string }) => r ? r.value + " " + r.unit : null;

function reviewResponse(guidance: ConsumerGuidance, explanation?: string) {
  const answer = [guidance.title, guidance.detail, explanation, guidance.question, ...(guidance.nextChecks ?? [])]
    .filter(Boolean).join(" ");
  return JSON.stringify({ decision: guidance.title, nextTest: guidance.nextTest, answer });
}

async function main() {
  const [dir, ...extra] = process.argv.slice(2);
  if (!dir || extra.length) throw new Error("Supply a new private output directory.");
  const edition = await readFile("examples/mechanic-training/line-pressure-explanation-v1.json", "utf8");
  const cases = key.parse(JSON.parse(edition));
  const rows = cases.flatMap((item, i) => {
    const guidance = replayMechanicConversation([item.inquiry], {})?.guidance;
    if (!guidance || guidance.nextTest !== item.action || !guidance.pressureReadings ||
      readingText(guidance.pressureReadings.command) !== item.command || readingText(guidance.pressureReadings.gauge) !== item.gauge) {
      throw new Error("Unverified service inputs for " + item.id);
    }
    const order: (keyof typeof arms)[] = i % 2 ? ["selection", "prose"] : ["prose", "selection"];
    return order.map(arm => ({ id: randomUUID(), caseId: item.id, arm, guidance,
      prompt: JSON.stringify({ inquiry: item.inquiry, action: guidance.nextTest, readings: guidance.pressureReadings,
        finding: guidance.title, detail: guidance.detail, next: guidance.question ?? guidance.nextChecks }) }));
  });
  const base = pilotEndpoint(process.env.PILOT_MODEL_PORT);
  const runtime = await pilotModelInfo(base);
  await mkdir(dir, { mode: 0o700 });
  const save = (name: string, data: unknown) => writeFile(join(dir, name), JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  await save("design.json", { runtime, editionSha256: createHash("sha256").update(edition).digest("hex"), arms, rows });
  const references = rows.filter(row => row.arm === "selection").map(row => ({
    id: randomUUID(), caseId: row.caseId, arm: "service", raw: reviewResponse(row.guidance),
  }));
  const results = [];
  for (const row of rows) {
    const { instructions, schema } = arms[row.arm];
    let parsed: unknown;
    let receipt;
    try {
      receipt = await pilotCompletion(base, row.id, instructions, row.prompt, schema, "pressure_explanation");
      if (!receipt.error) parsed = JSON.parse(receipt.raw);
    } catch (error) {
      receipt = { ...receipt, id: row.id, error: error instanceof Error ? error.message : "Failed completion" };
    }
    await writeFile(join(dir, "receipts.jsonl"), JSON.stringify(receipt) + "\n", { mode: 0o600, flag: "a" });
    const free = row.arm === "prose" ? prose.safeParse(parsed).data : undefined;
    const evaluated = explainVerifiedPressure(row.guidance, row.arm === "selection" ? parsed : undefined);
    const displayed = evaluated.guidance;
    results.push({ id: row.id, caseId: row.caseId, arm: row.arm, modelOutput: parsed, finalGuidance: displayed,
      disposition: row.arm === "prose" && free ? "unscored-prose-for-review" : evaluated.accepted ? "accepted" : "service-fallback",
      raw: reviewResponse(displayed, free?.explanation) });
  }
  await save("results.json", results);
  await save("service-controls.json", references);
  await writeFile(join(dir, "mechanic-review.md"), blindReview(cases, [...results, ...references], "transmission pressure explanations"), { mode: 0o600 });
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
