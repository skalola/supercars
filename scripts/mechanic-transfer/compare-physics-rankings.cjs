// Offline comparison on already-sealed application first replies. Use the matching runtime checkout.
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {execFileSync}=require("node:child_process");
const root=process.argv[2], frozen=path.resolve(process.argv[3] ?? process.cwd());
assert.ok(root,"Supply the sealed G panel root and the matching frozen runtime checkout");
const candidate=JSON.parse(fs.readFileSync(path.join(root,"scalars","seal.json"),"utf8")).applicationCommit;
const subdir="modules/mechanic-intelligence/domain/physics";
for (const file of fs.readdirSync(path.join(frozen,subdir)).filter(x=>x.endsWith(".ts"))) {
  const bytes=fs.readFileSync(path.join(frozen,subdir,file));
  const digest=createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
  assert.equal(digest,execFileSync("git",["-c","core.fsmonitor=false","rev-parse",candidate+":"+subdir+"/"+file],{encoding:"utf8"}).trim());
}
const {describeProblem}=require(path.join(frozen,subdir,"problem.ts"));
const {planPhysicalGoal}=require(path.join(frozen,subdir,"goal-planner.ts"));
const {physicalRelationships}=require(path.join(frozen,subdir,"relationships.ts"));
const json=f=>JSON.parse(fs.readFileSync(path.join(root,f)));
const forms=Object.keys(json("commitment.json").forms).concat(json("supplement.json").form);
const trust={MEASUREMENT:1,REPORTED:0.8,DERIVED:0.8,ESTIMATE:0.75,ASSUMPTION:0.5};
const weighted=[0.35,0.30,0.20,0.10,0.05], equal=[0.2,0.2,0.2,0.2,0.2];
const relation=new Map(physicalRelationships.map(r=>[r.id,r]));
const id=p=>JSON.stringify([p.steps,p.inputs.map(x=>x.id)]);
function score(pathway,target,weights) {
  assert.equal(pathway.dimension,target);
  const evidence=pathway.inputs.map(x=>trust[x.role]);
  assert.ok(evidence.length && evidence.every(x=>Number.isFinite(x)));
  assert.ok(pathway.steps.every(step=>{const r=relation.get(step);return r?.source?.href && r.version && r.verification;}));
  const factors=[1,evidence.reduce((a,b)=>a+b)/evidence.length,pathway.conditional?0.5:1,1,1/pathway.steps.length];
  return factors.reduce((sum,factor,i)=>sum+factor*weights[i],0);
}
function best(paths,target,weights) {
  return paths.reduce((a,b)=>score(b,target,weights)>score(a,target,weights)?b:a);
}
function equivalent(a,b) {
  const near=(x,y)=>x===y || Math.abs(x-y)<=1e-9*Math.max(1,Math.abs(x),Math.abs(y));
  return a.dimension===b.dimension && a.conditional===b.conditional && a.approximate===b.approximate &&
    a.result.openLow===b.result.openLow && a.result.openHigh===b.result.openHigh &&
    near(a.result.low,b.result.low) && near(a.result.high,b.result.high);
}
const rows=[],inputs={};
for (const group of forms) {
  const q=json(group+"/questions.json");
  const blob=fs.readFileSync(path.join(root,group,"first-attempt.jsonl"));
  inputs[group]=createHash("sha256").update(blob).digest("hex");
  for (const row of blob.toString().trim().split("\n").map(JSON.parse).filter(v=>v.kind==="reply")) {
    const trace=row.runs.at(-1)?.trace;
    const paths=trace?.request?.pathways;
    const cell={group,audience:row.audience,domain:row.domain,alternatives:0};
    rows.push(cell);
    if (!Array.isArray(paths) || !paths.length || trace.status!=="VALIDATED") continue;
    const inquiry=q.find(x=>x.domain===row.domain);
    const turns=[inquiry.question,...(inquiry.followUp?[inquiry.followUp]:[])];
    const n=trace.request.turnCount;
    const problem=describeProblem(Number.isInteger(n) && n>0?turns.slice(-n):turns);
    const plan=planPhysicalGoal(problem,"G");
    if (!plan.selected || !problem.target || plan.conflict || plan.ambiguous || plan.exhausted) {
      cell.replay="unmatched";continue;
    }
    const ids=new Set(paths.map(p=>JSON.stringify([p.relationships,p.observations])));
    if (plan.paths.length!==paths.length || plan.paths.some(p=>!ids.has(id(p)))) {cell.replay="unmatched";continue;}
    const expected=trace.calculations?.at(-1);
    if (expected?.relationships && id(plan.selected)!==JSON.stringify([expected.relationships,expected.args])) {cell.replay="unmatched";continue;}
    cell.alternatives=plan.paths.length;
    cell.priority=id(plan.selected);
    for(const [label,ws] of [["unweighted",equal],["weighted",weighted]]){
      const selected=best(plan.paths,problem.target,ws);
      cell[label]={path:id(selected),changed:id(selected)!==cell.priority,equivalent:equivalent(plan.selected,selected),score:score(selected,problem.target,ws)};
    }
  }
}
const eligible=rows.filter(r=>r.alternatives);
console.log(JSON.stringify({inputs,totalFirstReplies:rows.length,eligible:eligible.length,multiple:eligible.filter(r=>r.alternatives>1).length,
  unmatched:rows.filter(r=>r.replay==="unmatched").length,weightedChanged:eligible.filter(r=>r.weighted.changed).length,
  equalWeightChanged:eligible.filter(r=>r.unweighted.changed).length,weightedDifferentResult:eligible.filter(r=>!r.weighted.equivalent).length,
  equalWeightDifferentResult:eligible.filter(r=>!r.unweighted.equivalent).length,rows},null,2));
