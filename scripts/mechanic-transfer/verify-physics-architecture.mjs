// Verify saved first replies and recompute paired comparisons. No network or database.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {gunzipSync} from "node:zlib";

const root=process.argv[2] ?? "examples/mechanic-training/physics-engine";
const load=(...parts)=>readFileSync(join(root,...parts));
const json=(...parts)=>JSON.parse(load(...parts));
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const key=row=>[row.group,row.audience,row.domain].join("/");
const summary={};
const fresh=json("fresh","scores.json");
const controls=json("fresh","commitment.json").forms;
const supplement=json("fresh","supplement.json");
const forms={...controls,[supplement.form]:supplement};
const byStage={};
for(const stage of ["A","B","C","D","E","F","G"]){
  const final=stage==="G",native=stage==="A";
  const rows=native || final ? fresh.rows.filter(r=>r.source===(native?"standalone":"application")) : json("architecture",stage+".json").rows;
  assert.equal(rows.length,128);
  const index=new Map(rows.map(row=>[key(row),row]));
  assert.equal(index.size,128);
  byStage[stage]=index;
  const audit=native?null:new Map(json("architecture",stage+"-diagnostics.json").map(row=>[key(row),row]));
  if(audit)assert.equal(audit.size,128);
  const saved=native || final ? null : json("architecture",stage+".json");
  for(const [group,commitment] of Object.entries(forms)){
    const blob=native || final ? load("fresh",group,native?"standalone.jsonl":"first-attempt.jsonl")
      : gunzipSync(load("architecture","receipts",stage,group+".jsonl.gz"));
    const records=blob.toString().trim().split("\n").map(JSON.parse);
    const start=records.shift(); assert.equal(start.kind,"start"); assert.equal(records.pop().kind,"end");
    assert.equal(start.driverSha256,fresh.driver);
    assert.equal(start.questionsSha256,commitment.questionsSha256);
    if(!native){
      assert.equal(start.keyCommitment,commitment.keySha256);
      assert.equal(start.knowledgeSha256,fresh.knowledge);
      assert.equal(start.applicationCommit,saved?.candidate ?? fresh.candidate);
      assert.equal(start.buildId,saved?.buildId ?? fresh.buildId);
      if(stage!=="B") assert.equal(start.applicationCommit,fresh.candidate);
      if(saved)assert.equal(hash(blob),saved.receipts[group]);
    }
    for(const role of ["OWNER","SHOP"])for(let i=1;i<=8;i++){
      const domain="A"+i;
      if(!native)assert.deepEqual([records[0].kind,records[0].audience,records[0].domain],["attempt",role,domain]);
      if(!native)records.shift();
      const row=records.shift();assert.equal(row.audience,role);assert.equal(row.domain,domain);
      const result=row.reply?.result;
      const text=native ? row.answer ?? "[provider failure]" : role==="OWNER" ? row.reply.text :
        [result?.answer,result?.explanation,...(result?.nextChecks??[])].filter(Boolean).join(" ");
      const scored=index.get([group,role,domain].join("/"));
      assert.equal(hash(text.replace(/\s+/g," ").trim()),scored.answerSha256);
      if(scored.pass && scored.expectedOutcome==="result" && !native && role==="SHOP"){
        assert.equal(row.reply.httpStatus,200);assert.equal(result.disposition,"ANSWERED");
      }
    }
    assert.equal(records.length,0);
  }
  summary[stage]={};
  for(const role of ["OWNER","SHOP"]){
    const cohort=rows.filter(r=>r.audience===role);
    const technical=audit?cohort.map(r=>audit.get(key(r))):[];
    const count=(items,predicate)=>items.filter(predicate).length;
    const pct=(items,q)=>[...items].sort((a,b)=>a-b)[Math.ceil(items.length*q)-1];
    const outcome=(category)=>({
      passed:count(cohort,r=>r.expectedOutcome===category && r.pass),
      total:count(cohort,r=>r.expectedOutcome===category),
    });
    const form=group=>count(cohort,r=>r.group===group && r.pass);
    const previous=stage==="A"?null:byStage[String.fromCharCode(stage.charCodeAt(0)-1)];
    const numeric=technical.filter(x=>x.scope);
    const eligible=cohort.filter(r=>!(role==="OWNER" && r.group==="revisions" && ["A1","A2"].includes(r.domain)));
    summary[stage][role]={
      correct:count(cohort,r=>r.pass),critical:count(cohort,r=>r.criticalFailure),
      routingSensitivity:{
        included:eligible.length,correct:count(eligible,r=>r.pass),critical:count(eligible,r=>r.criticalFailure),
        gains:previous?count(eligible,r=>r.pass && !previous.get(key(r)).pass):null,
        losses:previous?count(eligible,r=>!r.pass && previous.get(key(r)).pass):null,
      },
      gains:previous?count(cohort,r=>r.pass && !previous.get(key(r)).pass):null,
      losses:previous?count(cohort,r=>!r.pass && previous.get(key(r)).pass):null,
      winsAgainstStandalone:count(cohort,r=>r.pass && !byStage.A.get(key(r)).pass),
      lossesAgainstStandalone:count(cohort,r=>!r.pass && byStage.A.get(key(r)).pass),
      providerCalls:cohort.reduce((s,r)=>s+r.calls,0),inputTokens:cohort.reduce((s,r)=>s+r.inputTokens,0),
      outputTokens:cohort.reduce((s,r)=>s+r.outputTokens,0),errors:cohort.reduce((s,r)=>s+r.errors,0),
      medianMs:pct(cohort.map(r=>r.ms),0.5),p95Ms:pct(cohort.map(r=>r.ms),0.95),
      result:outcome("result"),prerequisiteOrLimitation:outcome("limitation"),safety:outcome("safety"),
      intervalCorrect:form("envelopes"),networkCorrect:form("connections"),turnContextCorrect:form("revisions"),
      technical:native?null:{
        finalOperationCounts:Object.fromEntries([...new Set(technical.map(x=>x.operation).filter(Boolean))].sort().map(
          operation=>[operation,count(technical,x=>x.operation===operation)]
        )),
        singleNumericTargetCases:numeric.length,finalCalculationAcrossAll:count(technical,x=>x.finalCalculations>0),
        finalCalculationsWithBoundOperandIds:count(technical,x=>x.operandIdsBound),
        finalCalculationsUsingInactiveOperand:count(technical,x=>x.inactiveOperand),
        observedTargetUnitOnNumericSubset:count(numeric,x=>x.dimensionMatch!==null),
        targetUnitAlignedOnNumericSubset:count(numeric,x=>x.dimensionMatch),
        numericAnswerObservable:count(numeric,x=>x.numericMatch!==null),
        numericAnswerMatchesSealedResult:count(numeric,x=>x.numericMatch),
      },
    };
  }
}
console.log(JSON.stringify(summary,null,2));
