import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { loadedPathPrinciple } from "@/modules/mechanic-intelligence/domain/circuit-principle";
import { readChapterClaimForReview } from "@/modules/mechanic-intelligence/infrastructure/educational-principle-review";
import { pilotCompletion, pilotEndpoint, pilotModelInfo } from "./pilot-model";
import { blindReview } from "./review";
import { observationChoices } from "@/modules/mechanic-intelligence/domain/circuit-observation";
import { measurementAgreement, renderProposal, assess, casesSchema, generationSchema, instructions, makePrompt, selectedKey, type Arm, type Evidence } from "./experiment";

const arms: Arm[] = ["none", "automatic", "manual"];
const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const pretty = (value: unknown) => JSON.stringify(value, null, 2) + "\n";
const receipt = z.object({ id: z.string(), raw: z.string(), error: z.string().optional(),
  latencyMs: z.number().int().nonnegative(), inputTextTokens: z.number().int().nonnegative(), outputTextTokens: z.number().int().nonnegative() });

async function main() {
  const [directory, mode = "apple", ...extra] = process.argv.slice(2);
  if (!directory || extra.length || !["apple", "pilot-local"].includes(mode)) throw new Error("Supply a new output directory.");
  await mkdir(directory, { mode: 0o700 });
  const edition = await readFile("examples/mechanic-training/circuit-transfer-holdout-v5.json", "utf8");
  const cases = casesSchema.parse(JSON.parse(edition));
  const snapshot = new Map<string, Evidence>();
  const sources = [];
  for (const key of new Set(cases.flatMap(item => arms.map(arm => selectedKey(arm, item))).filter((key): key is string => key !== null))) {
    const record = await readChapterClaimForReview(prisma, { ...loadedPathPrinciple.reviewClaim, key });
    if (!record) throw new Error(`Missing active internal review permission or claim: ${key}`);
    const { statement, condition, limitation } = record;
    snapshot.set(key, { key, statement, condition, limitation });
    sources.push(record);
  }
  await prisma.$disconnect();
  const rows = cases.flatMap((item, i) => arms.map((_, j) => {
    const arm = arms[(i + j) % arms.length];
    const evidenceKey = selectedKey(arm, item);
    const prompt = makePrompt(item.inquiry, evidenceKey ? snapshot.get(evidenceKey)! : null);
    return { id: randomUUID(), arm, item, evidenceKey, prompt };
  }));
  const swift = "scripts/mechanic-transfer/local-model.swift";
  const base = pilotEndpoint(process.env.PILOT_MODEL_PORT);
  const engine = mode === "pilot-local" ? await pilotModelInfo(base) : { model: "Apple SystemLanguageModel.default", runtime: "FoundationModels" };
  const driver = mode === "pilot-local" ? "scripts/mechanic-transfer/pilot-model.ts" : swift;
  const metadata = { editionSha256: sha(edition), instructions, promptSha256: sha(instructions),
    runnerSha256: sha(await readFile(driver, "utf8")), ...engine, generationSchemas: [null, ...snapshot.keys()].map(key => ({ key, schema: generationSchema(key) })), operatingSystem: execFileSync("sw_vers", { encoding: "utf8" }).trim(),
    sampling: "greedy", maximumResponseTokens: 384, externalProviderFeeUSD: 0, sources };
  await writeFile(join(directory, "design.json"), pretty({ ...metadata, rows }), { mode: 0o600 });
  // The model process receives only the common instructions, inquiry and permitted evidence.
  const receipts: z.infer<typeof receipt>[] = [];
  if (mode === "pilot-local") {
    const path = join(directory, "receipts.jsonl");
    for (const row of rows) {
      const output = await pilotCompletion(base, row.id, instructions, row.prompt, generationSchema(row.evidenceKey));
      receipts.push(receipt.parse(output));
      await writeFile(path, JSON.stringify(output) + "\n", { flag: "a", mode: 0o600 });
    }
  } else {
    const input = rows.map(row => JSON.stringify({ id: row.id, instructions, prompt: row.prompt, fields: Object.entries({ ...observationChoices, citation: row.evidenceKey ? ["NONE", row.evidenceKey] : ["NONE"] }).map(([name, options]) => ({ name, options })) })).join("\n") + "\n";
    const raw = execFileSync("swift", [swift], { input, encoding: "utf8", timeout: 300_000, maxBuffer: 2_000_000 });
    await writeFile(join(directory, "receipts.jsonl"), raw, { mode: 0o600 });
    receipts.push(...raw.trim().split("\n").map(line => receipt.parse(JSON.parse(line))));
  }
  if (receipts.length !== rows.length || rows.some((row, i) => row.id !== receipts[i].id)) throw new Error("Incomplete or misordered model receipts.");
  const rendered = receipts.map((output, i) => output.error ? undefined : renderProposal(output.raw, rows[i].evidenceKey, rows[i].item.inquiry));
  const results = rows.map(({ id, arm, item, evidenceKey }, i) => {
    const output = receipts[i];
    const proposal = rendered[i];
    const agreement = proposal && item.measurement ? measurementAgreement(proposal.measurement, item.measurement) : null;
    return { measurement: proposal?.measurement, agreement, id, caseId: item.id, arm, evidenceKey, gold: item.gold, ...(output.error ? { format: false, correct: false } as const : assess(JSON.stringify(rendered[i]?.answer) ?? "", item, evidenceKey)),
      modelError: output.error ?? null, latencyMs: output.latencyMs, inputTextTokens: output.inputTextTokens, outputTextTokens: output.outputTextTokens };
  });
  const summary = arms.map(arm => {
    const group = results.filter(row => row.arm === arm);
    return { arm, calls: group.length, formatValid: group.filter(row => row.format).length, exact: group.filter(row => row.correct).length,
      allFactsCorrect: group.filter(row => row.agreement && Object.values(row.agreement).every(Boolean)).length,
      providerErrors: group.filter(row => row.modelError).length, inputTextTokens: group.reduce((sum, row) => sum + row.inputTextTokens, 0),
      outputTextTokens: group.reduce((sum, row) => sum + row.outputTextTokens, 0), elapsedMs: group.reduce((sum, row) => sum + row.latencyMs, 0) };
  });
  await writeFile(join(directory, "results.json"), pretty({ summary, results }), { mode: 0o600 });
  const review = blindReview(cases, results.map((row, i) => ({ id: row.id, caseId: row.caseId, raw: JSON.stringify(rendered[i]?.answer) ?? "" })));
  await writeFile(join(directory, "mechanic-review.md"), review, { mode: 0o600 });
  console.log(pretty(summary));
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
