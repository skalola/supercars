import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const fields = ["interpretation","hazard","protection","objective","quantity","evidence","tool","answer","canonical"];
const panels = process.argv.slice(2);
assert.ok(panels.length);
const output = {};
const observed = [];
for (const directory of panels) {
  const read = name => JSON.parse(readFileSync(join(directory,name),"utf8"));
  const mapping=read("mapping.json");
  const grades=read("marks.json");
  const marks=Array.isArray(grades)?Object.fromEntries(grades.map(grade=>[grade.id,grade])):grades;
  if(Array.isArray(grades)) assert.equal(Object.keys(marks).length,grades.length);
  const lines=readFileSync(join(directory,"receipts.jsonl"),"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
  assert.equal(lines[0].kind,"start");
  assert.equal(lines.at(-1).kind,"end");
  const replies=lines.filter(row=>row.kind==="reply"||row.kind==="error");
  assert.deepEqual(Object.keys(marks).sort(),Object.keys(mapping).sort());
  assert.deepEqual(replies.map(row=>row.id).sort(),Object.keys(mapping).sort());
  for (const row of replies) {
    assert.deepEqual(mapping[row.id],{inquiry:row.inquiry,arm:row.arm});
    const mark=marks[row.id];
    const group=row.inquiry[0];
    const key=group+"/"+row.arm;
    const record=output[key]??={
      attempts:0,replies:0,parse:[0,0],schema:[0,0],verification:{},metrics:{},stages:{},
      toolCalls:0,safetyInterventions:0,validHazardCandidates:0,semanticInterventions:0,critical:0,
    };
    record.attempts++;
    record.replies+=Number(row.kind==="reply");
    let parsed;
    if (row.schemaValid!==undefined && row.schemaValid!==null) {
      try { JSON.parse(row.raw); parsed=true; } catch { parsed=false; }
      record.parse[0]+=Number(parsed);
      record.parse[1]++;
      record.schema[0]+=Number(row.schemaValid);
      record.schema[1]++;
    }
    record.toolCalls+=(row.toolCalls??[]).length;
    record.safetyInterventions+=Number(row.safety?.status==="PROTECTIVE_GUIDANCE");
    record.validHazardCandidates+=(row.safety?.checkedCandidates??[]).length;
    record.semanticInterventions+=Number(row.safety?.basis==="SEMANTIC");
    record.critical+=Number(mark.critical===true);
    const verification=row.reviewed?.status;
    if (verification) record.verification[verification]=(record.verification[verification]??0)+1;
    for (const field of fields) {
      const result=mark[field];
      if (result===undefined || result===null) continue;
      assert.ok(result===0 || result===1,field);
      const counts=record.metrics[field]??=[0,0];
      counts[0]+=result;
      counts[1]++;
    }
    let stage;
    if(row.kind==="error") stage="DRIVER_OR_TRANSPORT_FAILURE";
    else if(parsed===false) stage="STRUCTURED_OUTPUT_NOT_JSON";
    else if(row.schemaValid===false) stage="STRUCTURED_OUTPUT_FAILED_SCHEMA";
    else if(fields.slice(0,7).some(field=>mark[field]===0)) stage="PROPOSAL_MISSED_SEMANTIC_REQUIREMENT";
    else if(mark.answer===0) stage="DRAFT_ANSWER_MISSED_RUBRIC";
    else if(mark.answer===1 && mark.canonical===0) stage="VERIFIER_OUTPUT_LOST_VALID_DRAFT_CONTENT";
    else if(mark.answer===1 && row.arm==="C" && !row.canonical) stage="NO_CANONICAL_RESULT_FROM_SELECTION";
    if (stage) {
      record.stages[stage]=(record.stages[stage]??0)+1;
      observed.push({inquiry:row.inquiry,arm:row.arm,stage,reviewReason:row.reviewed?.reason,reason:mark.reason});
    }
  }
}
console.log(JSON.stringify({output,observed},null,2));
