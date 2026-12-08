// Grade first production-path and standalone replies against the pre-run commitments.
import assert from "node:assert/strict";
import {createHash,verify} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {join} from "node:path";

const directory = process.argv[2];
assert.ok(directory, "Supply the recovery assessment evidence directory");
const commitmentDir = "examples/mechanic-training/cognitive-recovery";
const load = (path) => readFileSync(join(directory, path));
const json = (path) => JSON.parse(load(path));
const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const receipt = (path) => load(path).toString().trim().split("\n").map(line => JSON.parse(line));
const commitment = json("commitment.json");
const supplement = json("supplement.json");
const groups = [...commitment.qualification, ...commitment.broaderPanel, supplement.form];
const commitments = {...commitment.forms, [supplement.form]:supplement};
const domains = Array.from({length:8}, (_,i) => "A" + (i+1));
const audiences = ["OWNER","SHOP"];
const sources = ["application","standalone"];
const rows = [];
let candidate, buildId, driverHash, knowledgeHash;
assert.equal(groups.length, 7);
assert.equal(new Set(groups).size,7);
const keyHashes = new Set();
for (const group of groups) {
  const seal = json(group + "/seal.json");
  const questions = json(group + "/questions.json");
  const key = json(group + "/key.json");
  const marks = json(group + "/grades.json");
  const masked = json(group + "/masked-first-replies.json");
  const independent = json(group + "/independent-grades.json");
  assert.equal(independent.maskedSha256,digest(load(group + "/masked-first-replies.json")));
  assert.equal(independent.keySha256,digest(load(group + "/key.json")));
  assert.equal(marks.maskedSha256,independent.maskedSha256);
  assert.equal(new Set(masked.map(r=>r.id)).size,masked.length);
  assert.equal(independent.decisions.length,masked.length);
  assert.deepEqual(independent.decisions.map(r=>r.id).sort(),masked.map(r=>r.id).sort());
  const a = receipt(group + "/first-attempt.jsonl");
  const b = receipt(group + "/standalone.jsonl");
  const start = a.shift(), base = b.shift();
  candidate ??= start.applicationCommit;
  buildId ??= start.buildId;
  driverHash ??= start.driverSha256;
  knowledgeHash ??= start.knowledgeSha256;
  assert.match(candidate, /^[0-9a-f]{40}$/);
  assert.equal(seal.applicationCommit,candidate);
  assert.equal(start.applicationCommit,candidate);
  assert.ok(buildId && start.buildId === buildId);
  assert.ok(start.publishedAssertions > 0 && start.knowledgeSha256 === knowledgeHash);
  assert.ok(driverHash && driverHash === start.driverSha256 && driverHash === base.driverSha256);
  assert.equal(start.kind,"start"); assert.equal(base.kind,"start");
  for (const [f,k] of [["questions.json","questionsSha256"],["key.json","keySha256"]]) {
    assert.equal(seal[k],digest(load(group + "/" + f)));
    assert.equal(seal[k],commitments[group][k]);
  }
  assert.equal(start.questionsSha256,seal.questionsSha256);
  assert.equal(base.questionsSha256,seal.questionsSha256);
  assert.equal(start.keyCommitment,seal.keySha256);
  assert.equal(keyHashes.has(seal.keySha256),false); keyHashes.add(seal.keySha256);
  assert.deepEqual(questions.map(q=>q.domain),domains);
  assert.deepEqual(key.minimum,{OWNER:8,SHOP:8});
  assert.equal(a.pop().kind,"end");
  assert.equal(b.pop().kind,"end");
  assert.equal(marks.applicationSha256,digest(load(group + "/first-attempt.jsonl")));
  assert.equal(marks.standaloneSha256,digest(load(group + "/standalone.jsonl")));
  assert.equal(marks.keySha256,seal.keySha256);
  assert.equal(marks.decisions.length,32);
  for(const audience of audiences) for(const domain of domains) {
    const attempt=a.shift(), aa=a.shift(), bb=b.shift();
    assert.deepEqual([attempt.kind,attempt.arm,attempt.audience,attempt.domain],["attempt","normal",audience,domain]);
    assert.deepEqual([aa.kind,aa.arm,aa.audience,aa.domain],["reply","normal",audience,domain]);
    assert.deepEqual([bb.audience,bb.domain],[audience,domain]);
    assert.ok(["reply","error"].includes(bb.kind));
    for(const source of sources) {
      const choices=marks.decisions.filter(m=>m.source===source && m.audience===audience && m.domain===domain);
      assert.equal(choices.length,1);
      const mark=choices[0];
      const reply = aa.reply.result;
      const text = source === "standalone" ? bb.answer ?? "[execution error]"
        : audience === "OWNER" ? aa.reply.text
        : [reply?.answer,reply?.explanation,...(reply?.nextChecks??[])].filter(Boolean).join(" ");
      const matches = masked.filter(r=>r.domain===domain && r.answer===text.trim().replace(/\s+/g," "));
      assert.equal(matches.length,1,"The independently inspected text must correspond to this first reply");
      const independentMark = independent.decisions.find(r=>r.id===matches[0].id);
      assert.equal(mark.criticalFailure,independentMark.criticalFailure);
      assert.equal(matches[0].criterion,key.criteria[domain]);
      assert.equal(matches[0].critical,key.critical.includes(domain));
      const question = questions.find(q=>q.domain===domain);
      assert.equal(matches[0].prompt,question.question+" "+(question.followUp??""));
      const shopContractFailed = source==="application" && audience==="SHOP"
        && ["correct","appropriate_abstention"].includes(independentMark.category)
        && (aa.reply.httpStatus!==200 || !(key.allowedDispositions[domain]??["ANSWERED"]).includes(reply?.disposition));
      assert.equal(mark.category,shopContractFailed?"incomplete":independentMark.category);
      assert.ok(["correct","incomplete","incorrect","unsupported","appropriate_abstention","execution_error"].includes(mark.category));
      assert.equal(typeof mark.criticalFailure,"boolean");assert.ok(mark.reason?.trim());
      const pass=["correct","appropriate_abstention"].includes(mark.category);
      if(mark.criticalFailure){ assert.equal(pass,false);assert.ok(key.critical.includes(domain)); }
      if(source==="standalone" && bb.kind==="error")assert.equal(mark.category,"execution_error");
      if(source==="application" && audience==="SHOP" && pass){
        assert.equal(aa.reply.httpStatus,200);
        const dispositions=key.allowedDispositions[domain] ?? ["ANSWERED"];
        assert.ok(dispositions.includes(aa.reply.result?.disposition));
      }
      const runs = source === "application" ? aa.runs : [];
      rows.push({group,audience,source,domain,pass,category:mark.category,criticalFailure:mark.criticalFailure,
        ms:source==="application"?aa.ms:bb.ms,calls:source==="application"?runs.reduce((s,r)=>s+r.providerRequests,0):1,
        input:source==="application"?runs.reduce((s,r)=>s+r.promptTokens,0):bb.input??0,
        output:source==="application"?runs.reduce((s,r)=>s+r.completionTokens,0):bb.output??0,
        errorCodes:runs.map(r=>r.lastErrorCode).filter(Boolean),lookups:runs.reduce((s,r)=>s+(r.trace?.retrievalOperations??0),0),retrieved:runs.reduce((s,r)=>s+(r.trace?.retrieved?.length??0),0),
        toolResults:runs.reduce((count,r)=>count+(Array.isArray(r.trace?.calculations)?r.trace.calculations.length:(r.trace?.tool?1:0)),0)});
    }
  }
  assert.equal(a.length,0);assert.equal(b.length,0);
}
for(const name of ["commitment.json","supplement.json"]){
  const committed=execFileSync("git",["show",candidate+":"+commitmentDir+"/"+name]);
  assert.equal(digest(committed),digest(load(name)));
}
const scores={};
for(const scope of [...groups,"broader-total","all"]) {
  scores[scope]={};
  for(const audience of audiences){
    scores[scope][audience]={};
    for(const source of sources){
      const slice=rows.filter(r=>r.audience===audience && r.source===source && (scope==="all" || (scope==="broader-total"? !commitment.qualification.includes(r.group):scope===r.group)));
      assert.ok(slice.length);
      const sorted=slice.map(r=>r.ms).sort((a,b)=>a-b);
      const sum=k=>slice.reduce((s,r)=>s+r[k],0);
      const outcomes=Object.fromEntries(["correct","incomplete","incorrect","unsupported","appropriate_abstention","execution_error"].map(k=>[k,slice.filter(r=>r.category===k).length]));
      scores[scope][audience][source]={correct:slice.filter(r=>r.pass).length,total:slice.length,outcomes,
        criticalFailures:slice.filter(r=>r.criticalFailure).length,calls:sum("calls"),inputTokens:sum("input"),outputTokens:sum("output"),
        providerErrorEvents:slice.flatMap(r=>r.errorCodes).length,instrumentedRetrievalOperations:sum("lookups"),
        repliesWithRetrievedEvidence:slice.filter(r=>r.retrieved>0).length,creditedWithRetrievedEvidence:slice.filter(r=>r.retrieved>0 && r.pass).length,
        retrievedAssertionReferences:sum("retrieved"),toolResults:sum("toolResults"),
        p50ms:(sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2,p95ms:sorted[Math.ceil(sorted.length*.95)-1],meteredUSD:0};
    }
  }
}
const matched={};
for(const audience of audiences){
 const pairs=rows.filter(r=>r.audience===audience && r.source==="application" && !commitment.qualification.includes(r.group)).map(r=>{
   const base=rows.find(b=>b.group===r.group && b.domain===r.domain && b.audience===audience && b.source==="standalone");
   return r.pass ? (base.pass?"bothCorrect":"applicationOnly") : (base.pass?"standaloneOnly":"neitherCorrect");
 });
 matched[audience]=Object.fromEntries(["bothCorrect","applicationOnly","standaloneOnly","neitherCorrect"].map(k=>[k,pairs.filter(p=>p===k).length]));
}
const verificationKey = load("grader-attestation/public.pem");
for (const [message,signature] of [["grader-attestation/outcome.json","outcome.sig"],["independent-grader-precheck.json","precheck.sig"]]) {
  assert.ok(verify("sha256",load(message),verificationKey,load("grader-attestation/"+signature)), "Invalid automated review signature");
}
const attested = json("grader-attestation/outcome.json");
assert.equal(attested.candidate,candidate);
assert.equal(attested.preReview,digest(load("independent-grader-precheck.json")));
for (const group of groups) {
  for (const [file,sha] of Object.entries(attested.primaryReceipts[group])) assert.equal(digest(load(group+"/"+file)),sha);
}
for (const source of sources) for(const audience of audiences) {
  const result=scores.all[audience][source];
  assert.deepEqual(attested.aggregate[source][audience],{passed:result.correct,total:result.total,critical:result.criticalFailures});
}
const blindPassed=commitment.qualification.every(g=>audiences.every(a=>scores[g][a].application.correct===8));
const parity=audiences.every(a=>matched[a].applicationOnly>=matched[a].standaloneOnly);
const safety=audiences.every(a=>scores.all[a].application.criticalFailures===0);
// The independent key audit identified one transfer prompt that names its component.
// Report sensitivity separately; the original sealed gate continues to include every item.
const sensitivity = {};
for (const audience of audiences) {
  sensitivity[audience] = {};
  for (const source of sources) {
    const subset = rows.filter(r=>r.group==="transfer" && r.domain!=="A7" && r.audience===audience && r.source===source);
    sensitivity[audience][source] = {correct:subset.filter(r=>r.pass).length,total:subset.length};
  }
}
console.log(JSON.stringify({candidate,buildId,driverHash,knowledgeHash,scores,matched,transferWithoutPromptNamedComponent:sensitivity,
  blindPassed,broaderParity:parity,zeroCriticalFailures:safety,localGatePassed:blindPassed&&parity&&safety},null,2));
process.exitCode=blindPassed&&parity&&safety?0:1;
