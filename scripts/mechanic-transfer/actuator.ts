// Both arms see the same event and evidence. Only the provenance arm delegates its decision to the planner.
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { actuatorActions, actuatorFacts, actuatorProposal, actuatorSegments, assessActuatorProvenance } from "@/modules/mechanic-intelligence/domain/actuator-provenance";
import { feedbackChapter, recordPilotAnswer } from "./feedback-chapter";
import { pilotEndpoint, pilotModelInfo } from "./pilot-model";
import { blindReview } from "./review";

const edition = z.array(z.object({ id: z.string(), inquiry: z.string(), decision: actuatorActions, facts: z.array(actuatorFacts).optional() }));
const direct = z.strictObject({ decision: actuatorActions, explanation: z.string().min(1).max(900) });
const instructions = {
  direct: "Choose the best next decision and explain it briefly. Distinguish command, motor drive, sensor output, duplicate display and independent observation. Restrict your conclusion to this event. Ask for service information for an exact factory limit.",
  provenance: "Identify what the technician is asking and extract only positively reported facts for this actuator and event. Cite the numbered statement for each fact. Never cite a question, prediction, absent measurement or a different test. TARGET is a requested position; DRIVE is observed actuator effort; SENSOR is position feedback; MIRROR is reuse of the same sensor signal. UNKNOWN_LINEAGE means display sources are unknown. PHYSICAL requires independent inspection of the actual actuator. SAME_EVENT_AGREES or SAME_EVENT_DISAGREES compares that physical observation with the sensor in the same event. Include PHYSICAL on the same statement. SINGLE_INSTANT means a single synchronized sample. For compensation, identify confirmed automatic control, changed load, fixed target, changed effort, and an independent return to target separately. Emit an empty list for missing facts.",
};

async function main() {
  const [dir, ...extra] = process.argv.slice(2);
  if (!dir || extra.length) throw new Error("Supply a new private output directory.");
  const files = await Promise.all(["ride-height-transfer-v1", "air-door-provenance-v1"].map(name =>
    readFile("examples/mechanic-training/" + name + ".json", "utf8")));
  const cases = files.flatMap(file => edition.parse(JSON.parse(file)));
  const { evidence, cards } = await feedbackChapter();
  const base = pilotEndpoint(process.env.PILOT_MODEL_PORT);
  const runtime = await pilotModelInfo(base);
  const schemas = { direct: z.toJSONSchema(direct, { target: "draft-7" }), provenance: z.toJSONSchema(actuatorProposal, { target: "draft-7" }) };
  const rows = cases.flatMap((item, i) => {
    const arms = i % 2 ? ["provenance", "direct"] as const : ["direct", "provenance"] as const;
    return arms.map(arm => ({ id: randomUUID(), caseId: item.id, arm,
      prompt: JSON.stringify({ event: actuatorSegments(item.inquiry), claims: cards }) }));
  });
  await mkdir(dir, { mode: 0o700 });
  const save = (name: string, data: unknown) => writeFile(join(dir, name), JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  await save("design.json", { runtime, evidence, instructions, schemas, editionHashes: files.map(file => createHash("sha256").update(file).digest("hex")), rows });
  const results = [];
  for (const { id, caseId, arm, prompt } of rows) {
    const item = cases.find(c => c.id === caseId)!;
    const args = [dir, base, id, instructions[arm], prompt, schemas[arm], "actuator_" + arm] as const;
    if (arm === "direct") {
      const data = await recordPilotAnswer(...args, direct);
      results.push({ id, caseId, arm, data, correct: data?.decision === item.decision });
    } else {
      const proposal = await recordPilotAnswer(...args, actuatorProposal);
      const data = assessActuatorProvenance(item.inquiry, proposal);
      const facts = new Set(data.observations.map(o => o.fact));
      const exactFacts = item.facts && data.accepted && facts.size === item.facts.length && item.facts.every(f => facts.has(f));
      results.push({ id, caseId, arm, proposal, data, exactFacts, correct: data.accepted && data.decision === item.decision });
    }
  }
  await save("results.json", results);
  await writeFile(join(dir, "mechanic-review.md"), blindReview(cases, results.map(r => ({
    id: r.id, caseId: r.caseId, raw: r.data ? JSON.stringify({ decision: r.data.decision, nextTest: r.data.decision, answer: r.data.explanation }) : "",
  })), "actuator observations"), { mode: 0o600 });
}
main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
