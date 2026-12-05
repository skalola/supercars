import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { aseSourcingPlan } from "@/modules/benchmarking/domain/ase-sourcing-plan";
import { readTaskPrinciplesForReview } from "@/modules/mechanic-intelligence/infrastructure/educational-principle-review";
import { pilotCompletion } from "./pilot-model";

export async function feedbackChapter() {
  const task = aseSourcingPlan().tasks.find(t => t.id === "A4.B.27")!;
  const evidence = await readTaskPrinciplesForReview(prisma, task);
  if (evidence.basis !== "ANALOGY" || evidence.claims.length !== 4 || evidence.claims.some(c =>
    c.source.code !== "chapter-model-process-control-feedback" || c.source.revision !== "2026-08-07-adaptation-1")) {
    throw new Error("Expected the four active claims from the registered feedback edition by analogy.");
  }
  const cards = evidence.claims.map(({ key, statement, condition, limitation }) => ({ key, statement, condition, limitation }));
  return { task, evidence, cards };
}

export async function recordPilotAnswer<T>(dir: string, base: string, id: string, instructions: string, prompt: string,
  schema: object, name: string, decoder: z.ZodType<T>) {
  let data: T | undefined;
  let receipt;
  try {
    receipt = await pilotCompletion(base, id, instructions, prompt, schema, name);
    if (!receipt.error) data = decoder.parse(JSON.parse(receipt.raw));
  } catch (error) {
    receipt = { ...receipt, id, error: error instanceof Error ? error.message : "Failed completion" };
  }
  await writeFile(join(dir, "receipts.jsonl"), JSON.stringify(receipt) + "\n", { mode: 0o600, flag: "a" });
  return data;
}
