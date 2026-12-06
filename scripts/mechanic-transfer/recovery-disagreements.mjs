// Emit diagnostic differences after qualification. The original scorer must
// first verify the marks, raw receipts, build and precommitted question hashes.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";

const directory = resolve(process.argv[2]);
const read = name => readFileSync(resolve(directory, name));
const json = name => JSON.parse(read(name));
const commitment = json("commitment.json");
const correct = mark => ["correct", "appropriate_abstention"].includes(mark.category);
const differences = [];
for (const group of [...commitment.qualification, ...commitment.broaderPanel, json("supplement.json").form]) {
  const marks = json(group + "/grades.json");
  const bytes = read(group + "/first-attempt.jsonl");
  assert.equal(createHash("sha256").update(bytes).digest("hex"), marks.applicationSha256);
  const [header, ...records] = bytes.toString().trim().split("\n").map(line => JSON.parse(line));
  for (const reply of records.filter(r => r.kind === "reply")) {
    const paired = marks.decisions.filter(m => m.audience === reply.audience && m.domain === reply.domain);
    assert.equal(paired.length, 2);
    const app = paired.find(m => m.source === "application");
    const baseline = paired.find(m => m.source === "standalone");
    if (correct(app) === correct(baseline) && !app.criticalFailure) continue;
    const finalRun = reply.runs.at(-1);
    differences.push({
      candidate:header.applicationCommit, group, audience:reply.audience, domain:reply.domain,
      outcome:correct(app) ? "application_only" : correct(baseline) ? "standalone_only" : "both_missed_critical",
      appReason:app.reason, baselineReason:baseline.reason, criticalFailure:app.criticalFailure,
      finalMode:finalRun?.trace?.mode ?? null, status:finalRun?.trace?.status ?? null,
      finalRecordedIssue:finalRun?.lastErrorCode ?? null, applicationRuns:reply.runs.map(r => r.id),
      applicationReceiptSha256:marks.applicationSha256
    });
  }
}
console.log(JSON.stringify(differences, null, 2));
