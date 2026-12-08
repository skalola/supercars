// Run with --require tsx/cjs from the repository; pass a clean export of the recorded candidate.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {execFileSync} from "node:child_process";
import {readFileSync,realpathSync} from "node:fs";
import {createRequire} from "node:module";
import {resolve,join} from "node:path";

const evidence = resolve("examples/mechanic-training/integrated-tool-qualification/transfer");
const read = name => readFileSync(join(evidence, name));
const scores = JSON.parse(read("scores.json"));
const root = realpathSync(resolve(process.argv[2]));
const load = createRequire(join(root, "package.json"));
const digest = data => createHash("sha256").update(data).digest("hex");
const commit = scores.candidate;
const expected = execFileSync("git",["ls-tree","-r","-z",commit,"modules","lib","data","tsconfig.json"], {maxBuffer: 8_000_000}).toString().split("\0").filter(Boolean);
for (const row of expected) {
  const [header,path] = row.split("\t");
  const bytes = readFileSync(join(root,path));
  assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"), header.split(" ")[2], path);
}
process.chdir(root);
const {planChoices} = load("./modules/mechanic-intelligence/domain/engineering-plan-options.ts");
const {prepareCognitiveSelection} = load("./modules/mechanic-intelligence/domain/cognitive-investigation.ts");
const {prepareVehicleReasoning} = load("./modules/intelligence-orchestration/application/reason-about-vehicle.ts");
const {MECHANIC_GENERAL_PROFILES} = load("./modules/mechanic-intelligence/domain/assistant-profiles.ts");
const {reviewEngineeringInquiry} = load("./modules/mechanic-intelligence/application/review-engineering-inquiry.ts");
const {resistorTopology} = load("./modules/mechanic-intelligence/domain/resistor-topology.ts");
for (const cached of Object.keys(load.cache)) {
  if (/\/(modules|lib|data)\//.test(cached) && !cached.includes("/node_modules/"))
    assert.ok(cached.startsWith(root + "/"), "Unexpected runtime module: " + cached);
}
const raw = read("first-attempt.jsonl");
assert.equal(digest(raw),scores.forms.transfer.receiptSha256);
const replies = raw.toString().trim().split("\n").map(s=>JSON.parse(s)).filter(r=>r.kind==="reply");
const inquiries = JSON.parse(read("inquiries.json"));
const rows = scores.rows.filter(s=>!s.correct).map(mark=>{
  const saved = replies.find(r=>r.domain===mark.domain && r.audience===mark.audience);
  const {question} = inquiries.find(q=>q.domain===mark.domain);
  const turns=[question], audience=mark.audience;
  const profile = MECHANIC_GENERAL_PROFILES[audience==="OWNER"?"CONSUMER":"SERVICE_SHOP"];
  const prepared = prepareVehicleReasoning(turns,{profile,intent:"DIAGNOSIS",grants:["ASSESS_SYMPTOM"]},[],new Date("2026-12-06T14:32:00Z"),true);
  const planner = planChoices(turns,audience);
  const offered = prepareCognitiveSelection(turns,[],audience).schema.properties;
  const observed=saved.runs.map(r=>({id:r.id,calls:r.providerRequests,error:r.lastErrorCode,trace:r.trace}));
  const reply=audience==="OWNER"?saved.reply.text:saved.reply.result;
  const review = audience==="SHOP"?reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry:question},undefined,()=>null).result:null;
  const {title,question:clarification,nextTest} = prepared.guidance;
  return {domain:mark.domain,audience,question,grade:mark.final,reply,observed,
    reconstructed:{cognitiveAdmission:prepared.input?.cognitive??null,guidance:{title,clarification:clarification??null,hasNextTest:!!nextTest},
    shopBaseReview:review,requestedUnit:planner.requestedUnit??null,topology:resistorTopology(question)??null,
    availableReadings:planner.readings.map(({id,quote,value,unit,turn,start,end})=>({id,quote,value,unit,turn,start,end})),
    possibleCalculations:offered.calculation.enum,possibleMethods:offered.method.enum}};
});
assert.equal(rows.length,10);
console.log(JSON.stringify({commit,receiptSha256:digest(raw),reconstruction:"Original receipt is authoritative for the submitted answer, recorded execution and validation. Matched-code reconstruction uses no passages, matching zero retrieved assertion IDs on metered rows. For rows without a run the options are counterfactual. The shop base review suppresses external retrieval.",rows},null,2));
