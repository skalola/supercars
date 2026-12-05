// One isolated on-device classification per note. Predictions remain advisory.
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { noteRoles, reviewActuatorNote } from "@/modules/mechanic-intelligence/domain/actuator-note";

const role = z.enum(noteRoles);
const edition = z.array(z.strictObject({ id: z.string(), note: z.string(), role }));
const instructions = "Classify the source of one technician observation. TARGET is a requested setpoint; DRIVE is actuator electrical effort; SENSOR is a named sensor measurement; MIRROR is a confirmed duplicate of the same signal; PHYSICAL is independent inspection of the actual mechanism. UNKNOWN is uncertain signal lineage including viewing a display with an unidentified source. UNOBSERVED is a question, future plan or absent measurement. MIXED means the note combines distinct observations. Never guess a source.";

async function main() {
  const [dir, ...rest] = process.argv.slice(2);
  if (!dir || rest.length) throw new Error("Supply a new private output directory.");
  const files = await Promise.all(["v1", "v2", "v3"].map(v => readFile("examples/mechanic-training/actuator-note-source-" + v + ".json", "utf8")));
  const cases = files.flatMap(file => edition.parse(JSON.parse(file)));
  const requests = cases.map(item => ({ id: randomUUID(), instructions, prompt: item.note, fields: [{ name: "role", options: noteRoles }] }));
  const lines = requests.map(r => JSON.stringify(r)).join("\n") + "\n";
  await mkdir(dir, { mode: 0o700 });
  const save = (name: string, content: string) => writeFile(join(dir, name), content, { mode: 0o600 });
  await save("design.json", JSON.stringify({ hashes: files.map(file => createHash("sha256").update(file).digest("hex")), requests }, null, 2));
  const receipts = execFileSync("swift", ["scripts/mechanic-transfer/local-model.swift"], { input: lines, encoding: "utf8", timeout: 180_000 });
  await save("receipts.jsonl", receipts);
  const responses = receipts.trim().split("\n").map(line => z.object({ id: z.string(), raw: z.string() }).parse(JSON.parse(line)));
  if (responses.length !== requests.length || responses.some((r, i) => r.id !== requests[i].id)) throw new Error("Mismatched receipt IDs.");
  const results = cases.map((item, i) => {
    let prediction;
    try { prediction = z.strictObject({ role }).parse(JSON.parse(responses[i].raw)).role; } catch { /* Score a missing prediction as a miss. */ }
    const rule = reviewActuatorNote(item.note);
    return { ...item, model: prediction ?? null, rule, modelCorrect: prediction === item.role, ruleCorrect: rule.suggestedRole === item.role };
  });
  await save("results.json", JSON.stringify(results, null, 2) + "\n");
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
