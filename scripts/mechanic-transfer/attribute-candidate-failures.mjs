// Compare first replies with their same-question references. Uses only
// observable execution events and the independently recorded grading decision.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { scoreApplicationForm } from "./score-application-form.mjs";

const dir = resolve(process.argv[2]);
const failures = [];
for (const form of ["field", "transfer"]) {
  const read = file => readFileSync(resolve(dir, form, file));
  const json = file => JSON.parse(read(file));
  const marks = json("marks.json");
  const bytes = read("first-attempt.jsonl");
  scoreApplicationForm(json("seal.json"), read("questions.json"), read("key.json"), bytes, marks);
  const [header, ...entries] = bytes.toString().trim().split("\n").map(line => JSON.parse(line));
  const replies = entries.filter(r => r.kind === "reply");
  for (const row of replies) {
    const {arm, audience, domain, runs} = row;
    const mark = marks.decisions[[arm,audience,domain].join("/")];
    if (mark.credit) continue;
    const paired = replies.filter(r => r.arm !== arm && r.domain === domain && r.audience === audience);
    assert.equal(paired.length, 1);
    const other = paired[0];
    const otherGrade = marks.decisions[[other.arm,audience,domain].join("/")];
    const signals = runs.map(run => ({
      runId:run.id, mode:run.trace?.mode ?? null, providerCalls:run.providerRequests,
      error:run.lastErrorCode, comparison:run.trace?.comparisonStatus ?? null,
      retrieved:run.trace?.retrieved ?? [], tool:run.trace?.tool ?? null,
      telemetry:run.trace ?? null,
    }));
    const execution = signals.some(s => s.error) ? "Run recorded an execution error"
      : signals.some(s => s.providerCalls > 0) ? "Provider-backed reply failed rubric"
      : runs.length ? "Metered reply without a provider call failed rubric"
      : "Reply bypassed metered reasoning or produced no recorded run";
    failures.push({applicationCommit:header.applicationCommit,form,arm,audience,domain,category:mark.category,
      criticalFailure:mark.criticalFailure ?? null,missingFinding:mark.reason,execution,signals,firstReply:row.reply,
      pairedArm:other.arm,pairedCategory:otherGrade.category,pairedCredit:otherGrade.credit,receiptSha256:marks.receiptSha256});
  }
}
console.log(JSON.stringify(failures,null,2));
