// Local-only paired transfer check. Read keys only in the evaluator, never in a provider request.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { pressureActions } from "@/modules/mechanic-intelligence/domain/transmission-line-pressure";
import { readLinePressureFacts, publicReading } from "@/modules/mechanic-intelligence/domain/line-pressure-observations";
import { transmissionServiceEvidence } from "@/modules/mechanic-intelligence/domain/mechanical-measurement-evidence";
import { blindReview } from "./review";
import { pilotCompletion, pilotEndpoint, pilotModelInfo } from "./pilot-model";

const action = z.enum([...pressureActions, "INSUFFICIENT_SCOPE"]);
const fields = { command: z.string().nullable(), gauge: z.string().nullable(), action };
const editionSchema = z.array(z.strictObject({ id: z.string(), inquiry: z.string(), ...fields })).min(1);
const response = z.strictObject({ ...fields, explanation: z.string().min(1).max(1200) });
const decoder = z.toJSONSchema(response, { target: "draft-7" });
const guidance = transmissionServiceEvidence.linePressure;
const instructions = [
  "Assist a technician interpreting a transmission main-line pressure report. Pick the action that answers the actual question.",
  "Return command and gauge as the independently reported number and original unit (psi, bar, kPa or MPa), or null when absent. Preserve each reading even when they cannot be compared. A proposed or scanner-derived value is not a physical gauge observation.",
  "Return one action from " + action.options.join(", ") + " and a brief explanation to the technician.",
  guidance.relationship,
].join("\n");

function normalizeReading(s: string | null) {
  return s === null ? null : s.trim().toLowerCase().replace(/(\d)\s+(?=[a-z])/g, "$1");
}

async function main() {
  const [directory, ...extra] = process.argv.slice(2);
  if (!directory || extra.length) throw new Error("Supply a fresh private output directory.");
  await mkdir(directory, { mode: 0o700 });
  const edition = await readFile("examples/mechanic-training/line-pressure-transfer-v1.json", "utf8");
  const cases = editionSchema.parse(JSON.parse(edition));
  const base = pilotEndpoint(process.env.PILOT_MODEL_PORT);
  const engine = await pilotModelInfo(base);
  const rows = cases.flatMap((item, index) => {
    const facts = readLinePressureFacts(item.inquiry);
    const observations = { command: publicReading(facts.command) ?? null, gauge: publicReading(facts.gauge) ?? null,
      operatingPointReported: facts.hasOperatingPoint, sameCaptureReported: facts.matchedSample, conflictingConditions: facts.conflicting,
      applicableRange: facts.suppliedRange ? [publicReading(facts.suppliedRange.low), publicReading(facts.suppliedRange.high)] : null, question: facts.intent };
    return (index % 2 ? ["observations", "inquiry"] : ["inquiry", "observations"]).map(arm => ({
      id: randomUUID(), caseId: item.id, arm, prompt: JSON.stringify({ inquiry: item.inquiry, ...(arm === "observations" ? { observations } : {}) }),
    }));
  });
  const save = (name: string, data: unknown) => writeFile(join(directory, name), JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  await save("design.json", { ...engine, editionSha256: createHash("sha256").update(edition).digest("hex"), sourceId: guidance.id, instructions, decoder, rows });
  const results = [];
  for (const row of rows) {
    const receipt = await pilotCompletion(base, row.id, instructions, row.prompt, decoder, "transmission_pressure");
    await writeFile(join(directory, "receipts.jsonl"), JSON.stringify(receipt) + "\n", { flag: "a", mode: 0o600 });
    const item = cases.find(c => c.id === row.caseId)!;
    let data;
    try { data = receipt.error ? undefined : response.safeParse(JSON.parse(receipt.raw)).data; } catch { /* Keep the invalid receipt in the denominator. */ }
    const readingsCorrect = !!data && normalizeReading(data.command) === normalizeReading(item.command) && normalizeReading(data.gauge) === normalizeReading(item.gauge);
    const actionCorrect = data?.action === item.action;
    results.push({ id: row.id, caseId: row.caseId, arm: row.arm, format: !!data, readingsCorrect, actionCorrect, exact: readingsCorrect && actionCorrect, data });
  }
  await save("results.json", results);
  const packet = blindReview(cases, results.map(r => ({ id: r.id, caseId: r.caseId, raw: r.data ? JSON.stringify({
    decision: r.data.action, nextTest: r.data.action, answer: `Command: ${r.data.command ?? "unreported"}. Gauge: ${r.data.gauge ?? "unreported"}. ${r.data.explanation}`,
  }) : "" })), "transmission pressure inquiries");
  await writeFile(join(directory, "mechanic-review.md"), packet, { mode: 0o600 });
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
