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
const expected = z.string().regex(/^\d+(?:\.\d+)? (?:psi|bar|kPa|MPa)$/).nullable();
const reading = z.strictObject({ value: z.number().nonnegative(), unit: z.enum(["psi", "bar", "kPa", "MPa"]) }).nullable();
const editionSchema = z.array(z.strictObject({ id: z.string(), inquiry: z.string(), command: expected, gauge: expected, action })).min(1);
const response = z.strictObject({ command: reading, gauge: reading, action, explanation: z.string().min(1).max(1200) });
const decoder = z.toJSONSchema(response, { target: "draft-7" });
const guidance = transmissionServiceEvidence.linePressure;
const instructions = [
  "Assist a technician interpreting a transmission main-line pressure report. Pick the action that answers the actual question.",
  "For each reported pressure, return an object with its numeric value and original unit, or null when absent. Preserve each reading even when they cannot be compared. A proposed or scanner-derived value is not a physical gauge observation.",
  "Return one action from " + action.options.join(", ") + " and a brief explanation to the technician.",
  "Select the next action even when you cannot diagnose the fault. REQUEST_PHYSICAL_GAUGE for missing measured pressure; MATCH_OPERATING_POINT for unmatched measured conditions; REQUEST_SERVICE_RANGE to decide acceptability when the range is absent.",
  "REQUEST_TARGET_OR_RANGE when a gauge is reported but the target or reference needed for the comparison is missing. RANGE_MET_AT_TEST_POINT means the gauge meets the explicitly applicable interval; VERIFY_HYDRAULIC_CONTROL follows a repeatable deviation from that interval.",
  "VERIFY_DELIVERY_AT_LOAD addresses flow or volume at another load. A pressure value alone cannot establish that volume. INSUFFICIENT_SCOPE applies only when the inquiry is outside transmission main-line pressure.",
  guidance.relationship,
].join("\n");

function displayReading(value: z.infer<typeof reading>) {
  return value === null ? null : value.value + " " + value.unit;
}

async function main() {
  const [directory, ...extra] = process.argv.slice(2);
  if (!directory || extra.length) throw new Error("Supply a fresh private output directory.");
  await mkdir(directory, { mode: 0o700 });
  const edition = await readFile("examples/mechanic-training/line-pressure-transfer-v2.json", "utf8");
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
    const readingsCorrect = !!data && displayReading(data.command) === item.command && displayReading(data.gauge) === item.gauge;
    const actionCorrect = data?.action === item.action;
    results.push({ id: row.id, caseId: row.caseId, arm: row.arm, format: !!data, readingsCorrect, actionCorrect, exact: readingsCorrect && actionCorrect, data });
  }
  await save("results.json", results);
  const packet = blindReview(cases, results.map(r => ({ id: r.id, caseId: r.caseId, raw: r.data ? JSON.stringify({
    decision: r.data.action, nextTest: r.data.action, answer: `Command: ${displayReading(r.data.command) ?? "unreported"}. Gauge: ${displayReading(r.data.gauge) ?? "unreported"}. ${r.data.explanation}`,
  }) : "" })), "transmission pressure inquiries");
  await writeFile(join(directory, "mechanic-review.md"), packet, { mode: 0o600 });
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
