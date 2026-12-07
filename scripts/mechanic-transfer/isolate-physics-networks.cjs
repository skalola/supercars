// Offline interventions on the previously exposed transfer board. None of the keys enter a runtime module.
const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const load = createRequire(resolve(process.argv[2], "package.json"));
const { describeProblem } = load("./modules/mechanic-intelligence/domain/physics/problem");
const { networkRequest } = load("./modules/mechanic-intelligence/domain/physics/network-request");
const { solveDCNetwork } = load("./modules/mechanic-intelligence/domain/physics/dc-network");
const assessment = "examples/mechanic-training/physics-engine/final-transfer";
const read = name => JSON.parse(readFileSync(resolve(assessment, name), "utf8"));
const scores = read("scores.json").rows;
const qs = read("boards/questions.json");
const series = values => values.map((r,i) => [String(i),String(i+1),r]);
const parallel = values => values.map(r => ["0","1",r]);
const boards = [
  ["A1",series([3,16,8]),"3",3+16+8],
  ["A2",parallel([18,54]),"1",18*54/(18+54)],
  ["A3",[["0","1",5],["1","2",10],["1","2",10]],"2",5+10/2],
  ["A5",parallel([15,30]),"1",15*30/45],
  ["A7",series([2,3,7]),"3",2+3+7]
];
const cases = boards.map(([id,edges,reference,expected])=>{
  const inquiry=qs.find(q=>q.domain===id).question;
  const parsed=describeProblem([inquiry]);
  const statedTarget=networkRequest({...parsed,target:"resistance"});
  const branches=edges.map(([from,to,ohms],i)=>({id:"R"+i,from,to,ohms,source:"oracle-"+i}));
  const label = n => String.fromCharCode(65+Number(n));
  const canonical = edges.map(([a,b,r]) => `A resistor connects ${label(a)} to ${label(b)} with ${r} ohms.`).join(" ")
    + ` Find the equivalent resistance between A and ${label(reference)}.`;
  const throughRepresentation = networkRequest(describeProblem([canonical]));
  const result=solveDCNetwork({branches,positive:"0",reference});
  assert.ok(result.ok && Math.abs(result.ohms-expected)<1e-9);
  return {id,expected,nativeTarget:parsed.target,observations:parsed.active.map(o=>[o.dimension,o.value]),
    original:scores.filter(r=>r.group==="boards" && r.domain===id && r.source==="application").map(r=>[r.audience,r.pass]),
    targetAlone:statedTarget?.title??null,structuredDescription:throughRepresentation?.title??null, validatedPlan:{operation:"dc_nodal",branches,positive:"0",reference}, validatedGraphResult:result.ohms};
});
console.log(JSON.stringify(cases,null,2));
