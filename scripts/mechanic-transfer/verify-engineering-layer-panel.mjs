// Check the first-reply lineage and independently regenerate the reported totals.
// The grading decisions are observable outcome judgments bound to exact answer bytes.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {join} from "node:path";
const dir=process.argv[2];
const read=name=>readFileSync(join(dir,name));
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const jsonl=name=>read(name).toString().trim().split("\n").map(s=>JSON.parse(s));
const grade=JSON.parse(read("grades.json"));
for(const [path,hash] of Object.entries(grade.hashes)) assert.equal(digest(read(path)), hash, path);
const raw=jsonl("layers.jsonl");
const header=raw.shift(), footer=raw.pop();
assert.equal(header.kind,"start");
assert.equal(footer.kind,"end");
const byId=new Map();
const id=r=>[r.group,r.domain,r.audience,r.arm].join("/");
const forms=["field","extension","controls","transfer"];
for(const group of forms){
  const source=jsonl("full-"+group+".jsonl");
  const start=source.shift();
  assert.equal(source.pop().kind,"end");
  const form=raw.find(r=>r.kind==="form" && r.group===group);
  assert.equal(form.questionsSha256,start.questionsSha256);
  assert.equal(form.keySha256,start.keyCommitment);
  assert.equal(start.knowledgeSha256,header.graphHash);
  assert.equal(start.driverSha256,header.driverHash);
  for(const r of source.filter(r=>r.kind==="reply")){
    const reply=r.reply, result=reply.result;
    const answer=r.audience==="OWNER"?reply.text:[result?.answer,result?.explanation,...(result?.nextChecks??[])].filter(Boolean).join(" ");
    byId.set(id({...r,group,arm:"D"}),{answer});
  }
}
for(const r of raw.filter(r=>r.kind==="reply"))byId.set(id(r),r);
assert.equal(byId.size,256);assert.equal(grade.decisions.length,256);
const totals={};
for(const decision of grade.decisions){
  const r=byId.get(id(decision));assert.ok(r);
  byId.delete(id(decision));
  for(const field of decision.arm==="D"?["answer"]:["answer","native"]){
    assert.equal(digest((r[field]??"").trim().replace(/\s+/g," ")),decision[field+"Sha256"]);
  }
  const label=decision.group==="transfer"?"transfer":"panel";
  const arm=totals[decision.arm]??={};
  const audience=arm[decision.audience]??={};
  const count=audience[label]??=[0,0];
  count[0]+=Number(decision.passed);count[1]++;
}
assert.equal(byId.size,0);
assert.deepEqual(totals,grade.scores);
console.log(JSON.stringify(totals,null,2));
