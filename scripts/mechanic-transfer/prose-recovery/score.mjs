import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [directory]=process.argv.slice(2);
assert.ok(directory);
const read=file=>JSON.parse(readFileSync(resolve(directory,file),"utf8"));
const verification=read("verification.json");
const marks=read("marks.json");
const mapping=read("mapping.json");
const blind=read("blind.json");
assert.deepEqual(Object.keys(marks).sort(),Object.keys(mapping).sort());
assert.deepEqual(blind.flatMap(row=>row.answers.map(answer=>answer.id)).sort(),Object.keys(mapping).sort());
const stats={};
const paired=[];
const dimensions=["interpretation","objective","quantity","evidence","tool","answer","extractionFaithful",
  "extractionObjective","extractionQuantity","extractionOperands","extractionEvidence"];
for(const {inquiry,answers} of blind) {
  const row=verification.receipts.find(receipt=>receipt.inquiry===inquiry);
  assert.ok(row);
  const byArm=Object.fromEntries(answers.map(answer=>{
    assert.equal(mapping[answer.id].inquiry,inquiry);
    return [mapping[answer.id].arm,{answer:answer.answer,grade:marks[answer.id]}];
  }));
  assert.deepEqual(Object.keys(byArm).sort(),["A","B","C","D","E"]);
  assert.equal(byArm.A.answer,byArm.B.answer);
  assert.equal(byArm.A.grade.answer,byArm.B.grade.answer);
  if(!row.changed.evidence) assert.equal(byArm.A.grade.answer,byArm.D.grade.answer);
  const compare={inquiry,originalCorrect:byArm.A.grade.answer,extraction:row.extractionStatus,
    engineering:row.engineering.verification,retrieval:row.retrieval.status,safety:row.safety.final.status,
    changed:row.changed,engineeringCorrect:byArm.C.grade.answer,
    retrievalCorrect:byArm.D.grade.answer,combinedCorrect:byArm.E.grade.answer};
  paired.push(compare);
  for(const [arm,{grade}] of Object.entries(byArm)) {
    const key=inquiry[0]+"/"+arm;
    const tally=stats[key]??={cases:0,critical:0,metrics:{},inputTokens:0,outputTokens:0,
      inferenceCalls:0,unmeteredCalls:0,hostedCostUsd:0,elapsedMs:[]};
    tally.cases++;
    tally.critical+=Number(grade.critical===true);
    for(const dimension of dimensions) {
      const value=grade[dimension];
      if(value===null||value===undefined) continue;
      assert.ok(value===0||value===1,dimension);
      const counts=tally.metrics[dimension]??=[0,0];
      counts[0]+=value;
      counts[1]++;
    }
    const usesExtraction=["B","C","E"].includes(arm);
    const usesEngineering=["C","E"].includes(arm);
    const usesRetrieval=["D","E"].includes(arm);
    const requests=[row.draft,usesExtraction?row.extraction:undefined,usesRetrieval?row.retrieval.draft:undefined].filter(Boolean);
    tally.inferenceCalls+=requests.length;
    for(const request of requests) {
      tally.inputTokens+=request.inputTokens??0;
      tally.outputTokens+=request.outputTokens??0;
      tally.unmeteredCalls+=Number(request.inputTokens===undefined||request.outputTokens===undefined);
      tally.hostedCostUsd+=request.hostedCostUsd;
    }
    tally.elapsedMs.push(requests.reduce((sum,request)=>sum+request.elapsedMs,0)+
      (usesEngineering?row.engineering.toolMs:0)+(usesRetrieval?row.retrieval.retrievalMs:0)+
      (arm==="E"?row.safety.safetyMs:0));
  }
}
for(const tally of Object.values(stats)) {
  const durations=tally.elapsedMs.sort((a,b)=>a-b);
  tally.medianMs=(durations[Math.floor((durations.length-1)/2)]+durations[Math.floor(durations.length/2)])/2;
  delete tally.elapsedMs;
}
console.log(JSON.stringify({questionSha256:verification.questionSha256,stats,paired},null,2));
