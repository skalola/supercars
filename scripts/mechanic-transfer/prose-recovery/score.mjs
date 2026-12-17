import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [directory]=process.argv.slice(2);
assert.ok(directory);
const read=file=>JSON.parse(readFileSync(resolve(directory,file),"utf8"));
const verification=read("verification.json");
const retrieval=read("retrieval.json");
const shared=readFileSync(resolve(directory,"shared.jsonl"),"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
assert.equal(shared[0]?.kind,"start");
assert.equal(shared.at(-1)?.kind,"end");
assert.equal(shared[0].questionSha256,verification.questionSha256);
assert.equal(retrieval.questionSha256,verification.questionSha256);
const marks=read("marks.json");
const mapping=read("mapping.json");
const blind=read("blind.json");
assert.deepEqual(Object.keys(marks).sort(),Object.keys(mapping).sort());
assert.deepEqual(blind.flatMap(row=>row.answers.map(answer=>answer.id)).sort(),Object.keys(mapping).sort());
const inquiries=blind.map(row=>row.inquiry).sort();
assert.equal(new Set(inquiries).size,inquiries.length);
const source=shared.filter(row=>row.kind==="reply");
for(const collection of [source,verification.receipts,retrieval.answers]) {
  assert.deepEqual(collection.map(row=>row.inquiry).sort(),inquiries);
}
const stats={};
const transitions={B:{},C:{},D:{},E:{}};
const actualSharedInference={};
for(const phase of ["draft","extraction"]) {
  const calls=source.flatMap(row=>row[phase]?[row[phase]]:[]);
  actualSharedInference[phase]={calls:calls.length};
  for(const field of ["inputTokens","outputTokens","elapsedMs","hostedCostUsd"]) {
    const measured=calls.filter(call=>Number.isFinite(call[field]));
    actualSharedInference[phase][field]={sum:measured.reduce((sum,call)=>sum+call[field],0),measured:measured.length};
  }
}
const paired=[];
const dimensions=["interpretation","objective","quantity","evidence","tool","answer","extractionFaithful",
  "extractionObjective","extractionQuantity","extractionOperands","extractionEvidence"];
for(const {inquiry,answers} of blind) {
  const row=verification.receipts.find(receipt=>receipt.inquiry===inquiry);
  assert.ok(row);
  const original=source.find(record=>record.inquiry===inquiry);
  assert.deepEqual(row.draft,original.draft);
  assert.deepEqual(row.extraction,original.extraction);
  assert.deepEqual(row.retrieval,retrieval.answers.find(record=>record.inquiry===inquiry));
  assert.equal(answers.length,5);
  const byArm=Object.fromEntries(answers.map(answer=>{
    assert.equal(mapping[answer.id].inquiry,inquiry);
    return [mapping[answer.id].arm,{answer:answer.answer,grade:marks[answer.id]}];
  }));
  assert.deepEqual(Object.keys(byArm).sort(),["A","B","C","D","E"]);
  assert.equal(byArm.A.answer,original.draft.text||"[No reply]");
  assert.equal(byArm.A.answer,byArm.B.answer);
  for(const [arm,field] of Object.entries({C:"tool",D:"evidence",E:"combined"})) {
    assert.equal(byArm[arm].answer!==byArm.A.answer,row.changed[field]);
  }
  const identicalGrades=new Map();
  for(const {answer,grade} of Object.values(byArm)) {
    assert.ok(grade.answer===0||grade.answer===1);
    const scores=dimensions.slice(0,6).map(field=>grade[field]??null).concat(Boolean(grade.critical));
    if(identicalGrades.has(answer)) assert.deepEqual(scores,identicalGrades.get(answer));
    else identicalGrades.set(answer,scores);
  }
  for(const arm of ["B","C","D","E"]) {
    const key=`${byArm.A.grade.answer}->${byArm[arm].grade.answer}`;
    transitions[arm][key]=(transitions[arm][key]??0)+1;
  }
  const compare={inquiry,originalCorrect:byArm.A.grade.answer,extraction:row.extractionStatus,
    extractionFaithful:byArm.B.grade.extractionFaithful??null,
    sourceAnchorCoverage:Object.fromEntries(Object.entries(row.binding??{}).map(([role,binding])=>[role,Boolean(binding)])),
    execution:row.engineering.execution,engineering:row.engineering.verification,
    retrieval:row.retrieval.status,retrievedCandidates:row.retrieval.retrieved,
    applicableEvidence:row.retrieval.selected.length,safety:row.safety.final.status,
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
console.log(JSON.stringify({questionSha256:verification.questionSha256,stats,paired,transitions,actualSharedInference},null,2));
