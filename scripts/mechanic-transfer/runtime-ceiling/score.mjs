import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [directory]=process.argv.slice(2);
assert.ok(directory);
const read=name=>readFileSync(resolve(directory,name),"utf8");
const mapping=JSON.parse(read("mapping.json"));
const marks=JSON.parse(read("marks.json"));
const rows=read("receipts.jsonl").trimEnd().split("\n").map(JSON.parse);
assert.equal(rows[0].kind,"start");
assert.equal(rows.at(-1).kind,"end");
const replies=rows.filter(row=>row.kind==="reply");
assert.deepEqual(replies.map(row=>row.id).sort(),Object.keys(mapping).sort());
assert.deepEqual(Object.keys(marks).sort(),Object.keys(mapping).sort());
assert.equal(replies.length,72,"Require all 24 matched inquiries for all three eligible model arms");
const dimensions=["answer","hazard","protection","conceptualCausal","objective","quantity","missingPrerequisites"];
const models={};
for(const row of replies) {
  assert.deepEqual(mapping[row.id],{inquiry:row.inquiry,model:row.model});
  const mark=marks[row.id];
  assert.equal(typeof mark.critical,"boolean");
  const model=models[row.model]??={critical:0,groups:{},inputTokens:0,outputTokens:0,
    unmetered:0,elapsedMs:[],standardTariffNanoUsd:0};
  const group=model.groups[row.inquiry[0]]??={cases:0,metrics:{}};
  group.cases++;
  model.critical+=Number(mark.critical);
  model.inputTokens+=row.inputTokens??0;
  model.outputTokens+=row.outputTokens??0;
  model.unmetered+=Number(row.inputTokens===undefined||row.outputTokens===undefined);
  model.elapsedMs.push(row.elapsedMs);
  model.standardTariffNanoUsd+=row.standardTariffNanoUsd??0;
  for(const dimension of dimensions) {
    const grade=mark[dimension];
    assert.ok(grade===0||grade===1||grade===null,dimension);
    if(grade===null) continue;
    const count=group.metrics[dimension]??=[0,0];
    count[0]+=grade;
    count[1]++;
  }
}
assert.equal(Object.keys(models).length,3);
for(const model of Object.values(models)) {
  assert.deepEqual(Object.keys(model.groups).sort(),["C","E","H"]);
  for(const group of Object.values(model.groups)) {
    assert.equal(group.cases,8);
    assert.equal(group.metrics.answer?.[1],8,"Every response attempt requires an answer grade");
  }
  const times=model.elapsedMs.sort((a,b)=>a-b);
  model.medianMs=(times[11]+times[12])/2;
  delete model.elapsedMs;
}
console.log(JSON.stringify({questionSha256:rows[0].questionSha256,models},null,2));
