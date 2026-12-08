// Join observed methods to independently graded first replies. An answer-level grade cannot
// certify a single method; retain the receipt location so the attribution can be inspected.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { cognitiveSkills } from "../../modules/mechanic-intelligence/domain/engineering-plan";
import { diagnosticBranches } from "../../modules/mechanic-intelligence/domain/diagnostic-branches";

const root = "examples/mechanic-training/cognitive-recovery";
const read = (path: string) => readFileSync(join(root, path), "utf8");
const config = JSON.parse(read("commitment.json"));
const supplement = JSON.parse(read("supplement.json"));
type Witness = { group: string; domain: string; audience: string; run: string; accepted: boolean; answerPassed: boolean };
type Entry = { id: string; prerequisite: string; checks: string; predictions: string[]; witnesses: Witness[] };
const methods: Entry[] = Object.entries(cognitiveSkills).map(([id, skill]) => ({
  id, prerequisite: skill.condition, checks: skill.check,
  predictions: Object.entries(diagnosticBranches).find(([method]) => method === id)?.[1].map(b => b.id) ?? [],
  witnesses: [],
}));
let replies = 0;
for (const group of [...config.qualification, ...config.broaderPanel, supplement.form]) {
  const grades = JSON.parse(read(group + "/grades.json")).decisions;
  for (const line of read(group + "/first-attempt.jsonl").trim().split("\n")) {
    const row = JSON.parse(line);
    if (row.kind !== "reply") continue;
    replies++;
    const grade = grades.filter((g: {source: string; audience: string; domain: string}) =>
      g.source === "application" && g.audience === row.audience && g.domain === row.domain);
    assert.equal(grade.length, 1);
    for (const run of row.runs) {
      const trace = run.trace;
      for (const method of methods) {
        const accepted = trace?.method === method.id;
        if (accepted || trace?.nominated?.method === method.id) {
          method.witnesses.push({group, domain: row.domain, audience: row.audience, run: run.id,
            accepted, answerPassed: ["correct", "appropriate_abstention"].includes(grade[0].category)});
        }
      }
    }
  }
}
assert.equal(replies, 112);
console.log(JSON.stringify({assessedReplies: replies, methods}, null, 2));
