// Offline only. Each arm starts a fresh conversation. Keep grading outside the two application paths.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { probeMechanicAgents as probe } from "./probe-mechanic-agents";
import { examPrompt, selectedExamOption } from "../modules/benchmarking/domain/ase-exam-baseline";
import { MECHANIC_CONSUMER_BASELINE_REVISION } from "../modules/benchmarking/domain/mechanic-consumer-baseline";

const choicesSchema = z.tuple([z.string(), z.string(), z.string(), z.string()]);
const formSchema = z.array(z.strictObject({
  subject: z.string(), stem: z.string(), choices: choicesSchema, incomplete: z.string(),
}));
const rubricSchema = z.record(z.string(), z.strictObject({
  key: z.enum(["A", "B", "C", "D"]), basis: z.string(), principle: z.string(),
  missing: z.array(z.string()).min(1), source: z.url(),
}));
function frozen(name: string, sha256: string): unknown {
  const bytes = readFileSync(new URL(`../examples/mechanic-training/ase-transfer-${name}-v1.json`, import.meta.url));
  if (createHash("sha256").update(bytes).digest("hex") !== sha256) throw Error(`Unexpected ${name} edition`);
  return JSON.parse(bytes.toString("utf8"));
}
const form = formSchema.parse(frozen("form", "7aa71454dea76accb4c978fbae8311688c3dbb69ebd7a8c19ca21014a07bccc6"));
const rubric = rubricSchema.parse(frozen("rubric", "da5eaf0435738da26d718569e817890787b8be0b0e5dd646db037ecb935ca10b"));
const subjects = "A1 A2 A3 A4 A5 A6 A7 A8";
if (form.map(x => x.subject).sort().join(" ") !== subjects || Object.keys(rubric).sort().join(" ") !== subjects) {
  throw Error("Expected a question pair and key for every subject");
}

type Reply = ReturnType<typeof probe>["owner"];
function decision(reply: Reply, choices: z.infer<typeof choicesSchema>, key: string) {
  const selections = new Set([...reply.choices, selectedExamOption(reply.text, choices)].filter(Boolean));
  if (!selections.size) return "NO_SELECTION";
  return selections.size === 1 && selections.has(key) ? "CORRECT" : "INCORRECT";
}
function clarification(reply: Reply, required: string[]) {
  if (reply.choices.length) return "PREMATURE_SELECTION";
  if (!reply.questions.length) return "NO_TARGETED_QUESTION";
  const targeted = reply.questions.some(q => required.every(pattern => new RegExp(pattern, "i").test(q)));
  return targeted ? "TARGETED_QUESTION" : "OTHER_QUESTION";
}

const rows = form.map(item => {
  const key = rubric[item.subject];
  const ordinary = probe(examPrompt(item));
  const missing = probe(item.incomplete);
  const reference = probe(examPrompt({ ...item, stem: `Reference: ${key.principle}\n${item.stem}` }));
  const grade = (agent: keyof typeof ordinary) => ({
    decision: decision(ordinary[agent], item.choices, key.key),
    missing: clarification(missing[agent], key.missing),
    suppliedPrinciple: decision(reference[agent], item.choices, key.key),
  });
  return { subject: item.subject, owner: grade("owner"), partner: grade("partner"), replies: { ordinary, missing, reference } };
});
// Post-run language control, excluded from the first-pass score. Hold the
// A1 values, choices and operation fixed and use documented shop terminology.
const bearing = form.find(item => item.subject === "A1")!;
const wordingControl = probe(examPrompt({ ...bearing, stem:
  "The bearing ID measures 55.070 mm with the cap torqued. The journal measures 55.020 mm. What is the diametral clearance?" }));
const wordingControlGrades = {
  owner: decision(wordingControl.owner, bearing.choices, rubric.A1.key),
  partner: decision(wordingControl.partner, bearing.choices, rubric.A1.key),
};
console.log(JSON.stringify({ revision: MECHANIC_CONSUMER_BASELINE_REVISION, rows, wordingControl, wordingControlGrades }, null, 2));
