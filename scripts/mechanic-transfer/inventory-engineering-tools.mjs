// From the repository root: node --require tsx/cjs scripts/mechanic-transfer/inventory-engineering-tools.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { toolCatalog, calculateEngineering } = require("../../modules/mechanic-intelligence/domain/engineering-tools.ts");
const directory = "examples/mechanic-training/cognitive-recovery";
const read = path => readFileSync(join(directory, path));
const json = path => JSON.parse(read(path));
const digest = data => createHash("sha256").update(data).digest("hex");
const commitment = json("commitment.json");
const groups = [...commitment.qualification, ...commitment.broaderPanel, json("supplement.json").form];
const { compositeToolCatalog } = require("../../modules/mechanic-intelligence/domain/engineering-composite-tools.ts");
const tools = [...toolCatalog.map(({ id, inputs }) => ({ id, inputs, type: "formula" })),
  ...compositeToolCatalog.map(({ id }) => ({ id, type: "plan operation" }))];
const ids = new Set(tools.map(x => x.id));
const observations = [];
let inquiries = 0;
let candidate;
for (const group of groups) {
  const marks = json(group + "/grades.json");
  const data = read(group + "/first-attempt.jsonl");
  assert.equal(digest(data), marks.applicationSha256);
  const [header, ...records] = data.toString().trim().split("\n").map(line => JSON.parse(line));
  candidate ??= header.applicationCommit;
  assert.equal(candidate, header.applicationCommit);
  for (const reply of records.filter(r => r.kind === "reply")) {
    inquiries++;
    const grades = marks.decisions.filter(m => m.source === "application" && m.domain === reply.domain && m.audience === reply.audience);
    assert.equal(grades.length, 1);
    const grade = grades[0];
    const shop = reply.reply.result;
    const finalText = reply.audience === "OWNER" ? reply.reply.text
      : [shop?.answer, shop?.explanation, ...(shop?.nextChecks ?? [])].filter(Boolean).join(" ");
    for (const run of reply.runs) {
      const trace = run.trace;
      if (!trace) continue;
      const nomination = trace.nominated?.calculation?.split(" ")[0];
      const selected = new Set((trace.calculations ?? []).map(c => c.op));
      if (nomination && nomination !== "none") selected.add(nomination);
      for (const id of selected) {
        assert.ok(ids.has(id), "Unclassified operation: " + id);
        const results = (trace.calculations ?? []).filter(c => c.op === id).map(c => {
          const args = c.args.map(arg => trace.quantities?.find(q => q.id === arg));
          let reproduced = null;
          if (toolCatalog.some(t => t.id === id) && args.every(Boolean)) {
            const replay = calculateEngineering(id, args, c.unit);
            reproduced = replay.ok && replay.unit === c.unit && replay.value === c.value;
          }
          return { args: c.args, value: c.value, unit: c.unit, reproduced,
            displayed: Boolean(c.text && finalText.includes(c.text)) };
        });
        observations.push({ group, domain: reply.domain, audience: reply.audience, runId: run.id, id,
          nominated: nomination === id, results, grade: grade.category, reviewerReason: grade.reason });
      }
    }
  }
}
assert.equal(inquiries, 112);
const matrix = tools.map(tool => {
  const audiences = {};
  for (const audience of ["OWNER", "SHOP"]) {
    const records = observations.filter(o => o.audience === audience && o.id === tool.id);
    const results = records.flatMap(o => o.results);
    audiences[audience] = {
      nominations: records.filter(o => o.nominated).length, executions: results.length,
      reproduced: results.filter(r => r.reproduced === true).length,
      displayed: results.filter(r => r.displayed).length,
      correctRepliesWithDisplayedResult: records.filter(r => r.grade === "correct" && r.results.some(c => c.displayed)).length
    };
  }
  return { ...tool, audiences };
});
console.log(JSON.stringify({ candidate, inquiries, groups, matrix, observations }, null, 2));
