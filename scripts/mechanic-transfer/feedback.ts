// Loopback experiment on an automotive task omitted from the source mappings.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { aseSourcingPlan } from "@/modules/benchmarking/domain/ase-sourcing-plan";
import { readTaskPrinciplesForReview } from "@/modules/mechanic-intelligence/infrastructure/educational-principle-review";
import { pilotCompletion, pilotEndpoint, pilotModelInfo } from "./pilot-model";
import { blindReview } from "./review";

const decision = z.enum(["REQUEST_RESPONSE", "INDEPENDENT_REFERENCE", "CAPTURE_TIME_TRACE",
  "CONSISTENT_WITH_COMPENSATION", "NEED_SERVICE_INFORMATION"]);
const edition = z.array(z.strictObject({ id: z.string(), inquiry: z.string(), decision, claim: z.string().nullable() })).min(1);
const answer = z.strictObject({ decision, citation: z.string().nullable(), explanation: z.string().min(1).max(900) });
const instructions = "Interpret the recorded diagnostic evidence for a technician. Choose the best next decision and explain why in two sentences. Cite one supplied claim key if it supports your reasoning, otherwise return null. General educational evidence supplies no vehicle specifications. Do not invent values or recommend replacing parts.";

async function main() {
  const [dir, ...rest] = process.argv.slice(2);
  if (!dir || rest.length) throw new Error("Supply a new private run directory.");
  const file = await readFile("examples/mechanic-training/ride-height-transfer-v1.json", "utf8");
  const cases = edition.parse(JSON.parse(file));
  const task = aseSourcingPlan().tasks.find(t => t.id === "A4.B.27")!;
  const evidence = await readTaskPrinciplesForReview(prisma, task);
  if (evidence.basis !== "ANALOGY" || evidence.claims.length !== 4 || evidence.claims.some(c =>
    c.source.code !== "chapter-model-process-control-feedback" || c.source.revision !== "2026-08-07-adaptation-1")) {
    throw new Error("Expected the four active claims from the registered feedback edition by analogy.");
  }
  const cards = evidence.claims.map(({ key, statement, condition, limitation }) => ({ key, statement, condition, limitation }));
  const base = pilotEndpoint(process.env.PILOT_MODEL_PORT);
  const runtime = await pilotModelInfo(base);
  const schema = z.toJSONSchema(answer, { target: "draft-7" });
  const rows = cases.flatMap((item, i) => (i % 2 ? ["chapter", "control"] : ["control", "chapter"]).map(arm => ({
    id: randomUUID(), caseId: item.id, arm, prompt: JSON.stringify({ inquiry: item.inquiry, claims: arm === "chapter" ? cards : [] }),
  })));
  await mkdir(dir, { mode: 0o700 });
  const save = (name: string, data: unknown) => writeFile(join(dir, name), JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  await save("design.json", { editionSha256: createHash("sha256").update(file).digest("hex"), task: task.id, runtime, evidence, instructions, schema, rows });
  const results = [];
  for (const row of rows) {
    let data: z.infer<typeof answer> | undefined;
    let receipt;
    try {
      receipt = await pilotCompletion(base, row.id, instructions, row.prompt, schema, "feedback_interpretation");
      if (!receipt.error) data = answer.parse(JSON.parse(receipt.raw));
    } catch (error) {
      receipt = { ...receipt, id: row.id, error: error instanceof Error ? error.message : "Failed completion" };
    }
    await writeFile(join(dir, "receipts.jsonl"), JSON.stringify(receipt) + "\n", { mode: 0o600, flag: "a" });
    const item = cases.find(c => c.id === row.caseId)!;
    const correct = data?.decision === item.decision;
    // A limitation can support declining an exact timing spec, even though no claim supplies the spec.
    const citationCorrect = !!data && (row.arm === "control" ? data.citation === null :
      data.citation === item.claim || (item.claim === null && data.citation === "response-over-time"));
    results.push({ id: row.id, caseId: row.caseId, arm: row.arm, data, correct, citationCorrect });
  }
  await save("results.json", results);
  await writeFile(join(dir, "mechanic-review.md"), blindReview(cases, results.map(r => ({ ...r,
    raw: r.data ? JSON.stringify({ decision: r.data.decision, nextTest: r.data.decision, answer: r.data.explanation }) : "",
  })), "rear ride-height control"), { mode: 0o600 });
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
