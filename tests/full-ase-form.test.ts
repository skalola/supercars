import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import sections from "../modules/benchmarking/domain/ase-task-map.json";
import { verifyReleasePair } from "../scripts/mechanic-transfer/verify-ase-release-pair.mjs";
import { scoreFullForm } from "../scripts/mechanic-transfer/score-full-ase-form.mjs";

test("full-form evaluator counts independent arm failures and rejects retries and key substitutions", () => {
  const categories=["computation","concept","diagnosis","prerequisite","test-selection","procedure","safety","abstention"];
  const items=[45,45,40,40,45,50,50,50].flatMap((n,d)=>Array.from({length:n},(_,i)=>({
    id:`D${d}-${i}`,prompt:`fixture ${d} ${i}`,domain:`A${d+1}`,category:categories[i%8]})));
  const bytes=(x:unknown)=>Buffer.from(JSON.stringify(x));
  const hash=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
  const tasks=sections.flatMap(section=>Array.from({length:section.scored},()=>section.id+".1"));
  const keyRows=Object.fromEntries(items.map((i,n)=>[i.id,{criterion:"fixture",source:"fixture",primaryTaskId:tasks[n]}]));
  const form=bytes(items), key=bytes(keyRows);
  const seal={commit:"a".repeat(40),modelConfigSha256:"b".repeat(64),keySha256:hash(key),formSha256:hash(form)};
  const replies=["A","B","C","D","E","F"].flatMap(arm=>["OWNER","SHOP"].flatMap(audience=>items.map(({id})=>({arm,audience,id,status:"reply",text:"fixture"}))));
  const decisions=Object.fromEntries(replies.map(r=>[JSON.stringify([r.arm,r.audience,r.id]),{correct:true,critical:false,reason:"fixture"}]));
  const run=()=>{const capture=bytes({...seal,replies});return scoreFullForm(seal,form,key,capture,{decisions,keySha256:hash(key),captureSha256:hash(capture)});};
  assert.equal(run().fullSystemFormTargetMet,true);
  const capture=bytes({...seal,replies});
  const bundle={seal,questions:form,key,capture,marks:{decisions,keySha256:hash(key),captureSha256:hash(capture)}};
  assert.throws(()=>verifyReleasePair(bundle,bundle),/distinct forms/);
  const otherForm=bytes(items.map(i=>({...i,prompt:i.prompt+" second"})));
  const otherKey=bytes(Object.fromEntries(items.map(i=>[i.id,{...keyRows[i.id],criterion:"second criterion"}])));
  const otherSeal={...seal,formSha256:hash(otherForm),keySha256:hash(otherKey)};
  const otherCapture=bytes({...otherSeal,replies});
  const second={seal:otherSeal,questions:otherForm,key:otherKey,capture:otherCapture,
    marks:{decisions,keySha256:hash(otherKey),captureSha256:hash(otherCapture)}};
  for(const [task,expected] of [["A1.B.1",/Blueprint allocation/],["A1.A.9999",/primary ASE task/],["A2.A.1",/primary ASE task/]] as const) {
    const distorted=bytes({...keyRows,[items[0].id]:{...keyRows[items[0].id],primaryTaskId:task}});
    const keySha256=hash(distorted);
    assert.throws(()=>scoreFullForm({...seal,keySha256},form,distorted,capture,{...bundle.marks,keySha256}),expected);
  }
  const paired=verifyReleasePair(bundle,second);
  assert.equal(paired.fullSystemPerfectOnBoth,true);
  assert.equal(paired.parityAndGain,false);
  assert.equal(paired.releaseAuthorized,false);
  replies.at(-1)!.status="execution-error";
  assert.equal(run().scores["F/SHOP"].correct,364);
  assert.equal(run().fullSystemFormTargetMet,false);
  seal.keySha256="0".repeat(64);assert.throws(run);seal.keySha256=hash(key);
  replies[1]=replies[0];assert.throws(run);
});
