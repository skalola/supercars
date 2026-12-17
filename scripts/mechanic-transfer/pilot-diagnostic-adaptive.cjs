// Disposable DB and local Apple driver only. Reuse unfamiliar-transfer.cjs's
// real shared preparation/evaluator, and application-ablations.ts's interception.
const {resolve}=require("node:path");
const {randomUUID,createHash}=require("node:crypto");
const {writeFileSync,readFileSync}=require("node:fs");
const {execFileSync}=require("node:child_process");
const assert=require("node:assert/strict");
const [output]=process.argv.slice(2);
const binary=process.env.COGNITIVE_LOCAL_MODEL;
assert.ok(binary && output);
const env=require(resolve("tests/e2e/environment.ts")).getE2eEnvironment();
assert.match(new URL(env.databaseUrl).pathname,/^\/scd_unfamiliar_transfer_[a-z0-9_]+_e2e$/);
Object.assign(process.env,env.env,{GROQ_API_KEY:"offline-intercept-only",GROQ_MODEL:"Apple SystemLanguageModel",
  MECHANIC_EXECUTABLE_KNOWLEDGE:"0",MECHANIC_KNOWLEDGE_GRAPH:"0",MECHANIC_COGNITIVE_MAX_TOKENS:"6500"});
const {prisma}=require(resolve("lib/prisma.ts"));
const {prepareSharedInquiry}=require(resolve("lib/mechanic-assistant/prepare-shared-inquiry.ts"));
const {evaluateMechanicReasoningTrial}=require(resolve("lib/mechanic-assistant/evaluate-provider-trial.ts"));
const {registerControlExperiment,publishControlExperiment}=require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication.ts"));
const {revokeGraphSource}=require(resolve("modules/mechanic-intelligence/infrastructure/knowledge/workflow.ts"));

const tenant=randomUUID(), samples=[], calls=[];
const hash=value=>createHash("sha256").update(value).digest("hex");
const original=globalThis.fetch;
globalThis.fetch=async(url,init)=>{
  assert.equal(String(url),"https://api.groq.com/openai/v1/chat/completions");
  const req=JSON.parse(init.body);
  const input={schema:req.response_format.json_schema.schema,system:req.messages[0].content,user:req.messages[1].content};
  const result=JSON.parse(execFileSync(binary,[],{input:JSON.stringify(input)+"\n",encoding:"utf8",timeout:30000,
    env:{HOME:process.env.HOME,PATH:process.env.PATH,TMPDIR:process.env.TMPDIR}}));
  const tokens=result.inputTextTokens+result.outputTextTokens;
  assert.ok(tokens>0);
  calls.push({tokens,digest:hash(JSON.stringify(input))});
  return Response.json({choices:[{message:{content:result.raw}}],usage:{
    total_tokens:tokens,prompt_tokens:result.inputTextTokens,completion_tokens:result.outputTextTokens}});
};
// Independent, idealized positive-polarity rigs. Each run injects at most
// one interruption. Stages are translated from the simulated physical readings.
const cases=["solenoid shutter","inspection lamp"].flatMap(rig=>
  ["drive","response","feedback","none"].map(expected=>{
    const voltage=expected==="drive"?0:12;
    const current=voltage/(rig==="solenoid shutter"?8:24);
    const output=expected==="response"?0:rig==="solenoid shutter"?Math.max(0,current**2*3-2):voltage*current*0.15;
    const sense=expected==="feedback"?0:Math.min(5,output*4);
    const observations=[voltage>10,output>0.5,sense>2];
    const readings=["Measured drive","Independently observed response","Reported feedback"].map((s,i)=>s+" was "+(observations[i]?"present.":"absent."));
    const turn=["During the same activation of a non-inverting single-path "+rig+", command was on.",...readings,"Where is the interruption?"].join(" ");
    return {rig,expected,voltage,current,output,sense,turn};
  }));
const targets={drive:"delivered drive at the actuator",response:"independent physical response",feedback:"reported feedback"};
async function evaluate(arm,audience,item){
  process.env.MECHANIC_PROCEDURAL_REUSE=arm==="disabled"?"0":"1";
  const scope=audience==="CONSUMER"?undefined:tenant;
  const start=performance.now(),prior=calls.length;
  const trial=await prepareSharedInquiry([item.turn],audience,scope);
  const result=await evaluateMechanicReasoningTrial(trial,{reserve:async()=>{}},false,undefined,scope);
  const {title,detail,sources}=result.guidance;
  const trace=result.trace;
  const used=calls.slice(prior);
  const reuse=trace?.reason==="VERIFIED_CONTROL_STRATEGY";
  const finding=trace?.adaptiveExecution?.result;
  const expected=item.expected;
  const matched=expected==="none"?title==="The observations are consistent with a responding path":
    title==="Localize the discrepancy at the "+targets[expected];
  samples.push({arm,audience,rig:item.rig,expected,title,detail,sources,reason:trace?.reason,decision:result.decision,
    finding,matched,reuse,skill:trace?.skillId,revision:trace?.skillRevision,used,ms:performance.now()-start});
  if(arm==="enabled"||arm==="rollback"){
    assert.ok(reuse && matched && sources.length>0);
    assert.equal(finding.stage,expected);
    assert.equal(used.length,0);
  }else assert.ok(!reuse);
}
async function main(){
  const active=new Set();
  try{
    await prisma.enterpriseOrganization.create({data:{id:tenant,slug:tenant,name:"Offline diagnostic transfer",partnerType:"SERVICE_SHOP"}});
    const v1=await registerControlExperiment("public-control-bench-pilot-"+tenant,1);
    active.add(v1.id);
    await publishControlExperiment(v1.id);
    const audiences=["SERVICE_SHOP","CONSUMER"];
    for(const arm of ["disabled","enabled"]) for(const a of audiences)
      for(const item of cases) await evaluate(arm,a,item);
    for(const a of audiences) for(const variant of ["active-low","parallel","PWM"]) {
      await evaluate("inapplicable",a,{...cases[1],turn:cases[1].turn.replace("non-inverting",variant),rig:variant});
    }
    const v2=await registerControlExperiment("public-control-bench-pilot-"+tenant,2);
    active.add(v2.id);
    await publishControlExperiment(v2.id);
    await revokeGraphSource(v2.id);
    active.delete(v2.id);
    for(const a of audiences) await evaluate("withdrawn",a,cases[2]);
    await publishControlExperiment(v1.id,"ROLLBACK");
    for(const a of audiences) await evaluate("rollback",a,cases[2]);
  }finally{
    globalThis.fetch=original;
    for(const id of active) await revokeGraphSource(id);
    await prisma.enterpriseOrganization.deleteMany({where:{id:tenant}});
    await prisma.$disconnect();
  }
  const totals={};
  for(const arm of new Set(samples.map(x=>x.arm))){
    const group=samples.filter(x=>x.arm===arm);
    const completions=group.flatMap(x=>x.used);
    totals[arm]={cases:group.length,matched:group.filter(x=>x.matched).length,reuses:group.filter(x=>x.reuse).length,
      calls:completions.length,tokens:completions.reduce((n,c)=>n+c.tokens,0),ms:group.reduce((s,r)=>s+r.ms,0)};
  }
  writeFileSync(output,JSON.stringify({model:"Apple SystemLanguageModel",binary:hash(readFileSync(binary)),cases,totals,samples},null,2)+"\n",{flag:"wx",mode:0o600});
  console.log(totals);
}
main().catch(error=>{console.error(error);process.exitCode=1});
