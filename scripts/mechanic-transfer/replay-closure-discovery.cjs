// Run via node --import tsx, after first replies, against the frozen candidate.
// These are offline discovery outputs, never evidence that a provider selected a tool.
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join, resolve} = require("node:path");
const {createRequire} = require("node:module");
const [frozen, directory, group] = process.argv.slice(2);
const load = createRequire(resolve(frozen,"package.json"));
const domain = "./modules/mechanic-intelligence/domain/";
const {engineeringObservationState} = load(domain+"engineering-perception");
const {planChoices} = load(domain+"engineering-plan-options");
const {resolveQuantityRequest} = load(domain+"engineering-quantity-request");
const {resolveCircuitRequest} = load(domain+"circuit-request-result");
const {resistorConnections} = load(domain+"resistor-topology");
const read = name=>JSON.parse(readFileSync(join(directory,group,name),"utf8"));
const receipts=readFileSync(join(directory,group,"first-attempt.jsonl"),"utf8").trim().split("\n").map(s=>JSON.parse(s));
assert.equal(receipts[0].applicationCommit,read("seal.json").applicationCommit);
assert.equal(receipts[0].buildId,readFileSync(join(frozen,".next/BUILD_ID"),"utf8").trim());
assert.equal(receipts.at(-1).kind,"end");
const rows=[];
for(const q of read("questions.json")) for(const audience of ["OWNER","SHOP"]) {
 const turns=[q.question,q.followUp].filter(Boolean);
 const observation=engineeringObservationState(turns);
 const choices=planChoices(turns,audience);
 const resolved=resolveQuantityRequest(turns,audience)??resolveCircuitRequest(turns,audience);
 const raw=receipts.find(r=>r.kind==="reply"&&r.audience===audience&&r.domain===q.domain);
 const trace=raw.runs.at(-1)?.trace;
 rows.push({audience,domain:q.domain,offline:{readings:observation.readings,superseded:[...observation.superseded],unresolved:[...observation.unresolved],
  requestedUnit:choices.requestedUnit??null,offeredCalculations:choices.choices,connectivity:resistorConnections(turns.join(" ")),
  resolved:resolved?{status:resolved.status,request:resolved.request,title:resolved.title,detail:resolved.detail,calculations:resolved.calculations}:null},
  observed:{runIds:raw.runs.map(r=>r.id),hasInitialOwnerReply:!!raw.initialOwnerReply,mode:trace?.mode??null,status:trace?.status??null,reason:trace?.reason??null,
  nomination:trace?.nominated??null,calculations:trace?.calculations??[],request:trace?.request??null}});
}
console.log(JSON.stringify({candidate:receipts[0].applicationCommit,buildId:receipts[0].buildId,rows},null,2));
