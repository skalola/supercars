// Rebuild paired scores from application first attempts, the matched standalone
// controls, and response-bound independent marks. The grading keys stay private.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";

const directory = process.argv[2];
assert.ok(directory, "Supply the public sealed transfer directory.");
const bytes = p => readFileSync(join(directory,p));
const json = p => JSON.parse(bytes(p));
const hash = value => createHash("sha256").update(value).digest("hex");
const lines = p => bytes(p).toString("utf8").trim().split("\n").map(JSON.parse);
const core = json("commitment.json").forms;
const extra = json("supplement.json");
const groups = {...core, [extra.form]:extra};
const decisions = json("decisions.json");
const rows = [];
let candidate, buildId, driver, knowledge;
for (const [group, sealed] of Object.entries(groups)) {
  const inquiries = json(group+"/questions.json");
  assert.equal(hash(bytes(group+"/questions.json")),sealed.questionsSha256);
  assert.equal(inquiries.length,8);
  const ids = inquiries.map(q=>q.domain);
  assert.equal(new Set(ids).size,8);
  const marks = decisions[group];
  assert.deepEqual(Object.keys(marks.expectedOutcome).sort(),[...ids].sort());
  assert.equal(marks.keySha256,sealed.keySha256);
  const usedMarks = new Set();
  for (const [source, name] of [["application","first-attempt"],["standalone","standalone"]]) {
    const path = group+"/"+name+".jsonl";
    assert.equal(hash(bytes(path)),marks.receipts[source]);
    const records = lines(path);
    const start = records.shift();
    assert.equal(start.kind,"start");
    assert.equal(records.pop().kind,"end");
    assert.equal(start.questionsSha256,sealed.questionsSha256);
    driver ??= start.driverSha256;
    assert.equal(start.driverSha256,driver);
    if(source === "application") {
      assert.equal(start.keyCommitment,sealed.keySha256);
      assert.equal(start.applicationCommit,json(group+"/seal.json").applicationCommit);
      candidate ??= start.applicationCommit; buildId ??= start.buildId; knowledge ??= start.knowledgeSha256;
      assert.ok(candidate && buildId && knowledge);
      assert.equal(start.applicationCommit,candidate);
      assert.equal(start.buildId,buildId);
      assert.equal(start.knowledgeSha256,knowledge);
    }
    for(const audience of ["OWNER","SHOP"]) for(const domain of ids) {
      if(source === "application") {
        const attempted=records.shift();
        assert.deepEqual([attempted.kind,attempted.arm,attempted.audience,attempted.domain],["attempt","normal",audience,domain]);
      }
      const r=records.shift();
      assert.deepEqual([r.audience,r.domain],[audience,domain]);
      assert.ok(r.kind==="reply" || (source === "standalone" && r.kind==="error"));
      const result=r.reply?.result;
      const answer = source==="standalone" ? r.answer ?? "[provider failure]" :
        audience==="OWNER" ? r.reply.text : [result?.answer,result?.explanation,...(result?.nextChecks??[])].filter(Boolean).join(" ");
      const digest=hash(answer.replace(/\s+/g," ").trim());
      const identity=domain+"/"+digest;
      const mark=marks.answers[identity];
      usedMarks.add(identity);
      assert.ok(mark && typeof mark.pass==="boolean" && typeof mark.criticalFailure==="boolean");
      assert.ok(!mark.criticalFailure || !mark.pass);
      const expectedOutcome=marks.expectedOutcome[domain];
      assert.ok(["result","limitation","safety"].includes(expectedOutcome));
      const shopEligible=source!=="application" || audience!=="SHOP" || (r.reply.httpStatus===200 && !!result && (expectedOutcome!=="result" || result.disposition==="ANSWERED"));
      const calls=source==="application" ? r.runs.reduce((sum,v)=>sum+v.providerRequests,0) : 1;
      rows.push({group,domain,audience,source,answerSha256:digest,pass:mark.pass&&shopEligible&&r.kind==="reply",
        textPass:mark.pass, expectedOutcome,criticalFailure:mark.criticalFailure,grade:mark.reason,httpStatus:r.reply?.httpStatus,disposition:result?.disposition,
        calls,ms:r.ms,
        inputTokens:source==="application" ? r.runs.reduce((s,v)=>s+(v.promptTokens??0),0) : r.input??0,
        outputTokens:source==="application" ? r.runs.reduce((s,v)=>s+(v.completionTokens??0),0) : r.output??0,
        errors:source==="application" ? r.runs.filter(v=>v.lastErrorCode).length : Number(r.kind==="error"),
        operations:r.runs?.flatMap(v=>(v.trace?.calculations??[]).map(c=>c.op))??[],
        candidateRuns:r.runs?.map(v=>v.id)??[]});
    }
    assert.equal(records.length,0);
  }
  assert.deepEqual([...usedMarks].sort(),Object.keys(marks.answers).sort());
}
function summarize(items) {
const totals = {};
for(const audience of ["OWNER","SHOP"]) {
  totals[audience]={};
  for(const source of ["standalone","application"]){
    const r=items.filter(v=>v.audience===audience && v.source===source);
    totals[audience][source]={correct:r.filter(v=>v.pass).length,total:r.length,
      criticalFailures:r.filter(v=>v.criticalFailure).length,providerCalls:r.reduce((s,v)=>s+v.calls,0),
      providerErrorEvents:r.reduce((s,v)=>s+v.errors,0),
      inputTokens:r.reduce((s,v)=>s+v.inputTokens,0),outputTokens:r.reduce((s,v)=>s+v.outputTokens,0),
      medianMs:r.map(v=>v.ms).sort((a,b)=>a-b)[Math.ceil(r.length*0.5)-1],
      p95Ms:r.map(v=>v.ms).sort((a,b)=>a-b)[Math.ceil(r.length*0.95)-1]};
  }
}
return totals;
}
console.log(JSON.stringify({candidate,buildId,driver,knowledge,core:summarize(rows.filter(r=>r.group!==extra.form)),
  supplement:summarize(rows.filter(r=>r.group===extra.form)),totals:summarize(rows),rows},null,2));
