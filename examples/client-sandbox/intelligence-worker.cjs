// Sandbox process boundary: React server-only modules cannot load in the widget renderer.
const {spawnSync} = require("node:child_process");
const {randomUUID} = require("node:crypto");
const db = process.env.SCD_INTELLIGENCE_DATABASE_URL;
if (!/^postgresql:\/\/[a-zA-Z0-9_]+@127\.0\.0\.1:\d+\/scd_specialists(?:_withdrawal)?_e2e$/.test(db)) throw Error("Use the disposable specialist database");
const free = process.env.GROQ_FREE_API_KEY?.trim();
const model = free ? "openai/gpt-oss-120b" : "Apple SystemLanguageModel";
Object.assign(process.env, { DATABASE_URL:db, E2E_DATABASE_URL:db, MECHANIC_KNOWLEDGE_GRAPH:"1",
  MECHANIC_EXECUTABLE_KNOWLEDGE:"1", MECHANIC_PROCEDURAL_REUSE:"1", MECHANIC_COGNITIVE_MAX_TOKENS:"6500",
  GROQ_MODEL:model, GROQ_API_KEY:free || (process.env.SCD_APPLE_DRIVER ? "offline-only" : "") });
const { proseKind, proseFirst } = require("./prose-first.cjs");
const {prisma} = require("../../lib/prisma.ts");
const {prepareSharedInquiry} = require("../../lib/mechanic-assistant/prepare-shared-inquiry.ts");
const {evaluateMechanicReasoningTrial} = require("../../lib/mechanic-assistant/evaluate-provider-trial.ts");
const {RecoveryAgentProviderError} = require("../../lib/enterprise/recovery-agent-provider.ts");
const {civilianPrinciples} = require("../../modules/mechanic-intelligence/infrastructure/knowledge/civilian-principles.ts");
const publication = require("../../modules/mechanic-intelligence/infrastructure/knowledge/control-strategy-publication.ts");
async function seed() {
  await civilianPrinciples(true);
  for(const kind of ["Control","Parallel"]) {
    const source = await publication["register"+kind+"Experiment"]("public-"+kind.toLowerCase()+"-bench-transfer-"+randomUUID().slice(0,12),1);
    await publication["publish"+kind+"Experiment"](source.id);
  }
  console.log(await prisma.mechanicAssertion.groupBy({by:["status"],_count:true}));
}

// As in application-ablations.ts, the provider contract runs locally. There is no HTTP fallback.
if (!free) globalThis.fetch = async (url,init) => {
  if (String(url)!=="https://api.groq.com/openai/v1/chat/completions") throw Error("External requests disabled");
  const req=JSON.parse(init.body);
  const input={schema:req.response_format.json_schema.schema,system:req.messages[0].content,user:req.messages[1].content};
  const run=spawnSync(process.env.SCD_APPLE_DRIVER,[],{input:JSON.stringify(input)+"\n",encoding:"utf8",timeout:24000,
    env:{PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR}});
  if(run.status!==0) throw new RecoveryAgentProviderError("LOCAL_GENERATION_FAILED");
  const r=JSON.parse(run.stdout);
  return Response.json({choices:[{message:{content:r.raw}}],usage:{prompt_tokens:r.inputTextTokens,
    completion_tokens:r.outputTextTokens,total_tokens:r.inputTextTokens+r.outputTextTokens}});
};

const {adjacentPublished} = require("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval.ts");
const edition = require("../../data/mechanic-manuals/civilian-principles-v1.json");

// An explicit, single-subject definition can be answered from an authorized
// graph edge. Never use a static summary as the answer or infer a repair.
async function definition(turns,tenant) {
  const question=turns.at(-1).trim().toLowerCase();
  const normalized=question.replace(/^what (function|role|purpose) does (.+?) (?:perform|serve|play)(?= in |[?.]?$)/,"what is the $1 of $2")
    .replace(/ do in /," in ");
  const request=normalized.match(/^(?:explain (?:the )?(?:function|purpose|role) of|what is (?:the )?(?:function|purpose|role) of|what does|how does) (?:an? |the )?([a-z -]+?)(?: mean| work| do)?[?.]?$/);
  if(!request || turns.length!==1) return;
  const name=request[1].replace(/-/g," ").replace(/ +/g," ").trim();
  // Accept a synonym only when every named facet is present and
  // no residual qualifiers remain outside the generic system context.
  const subject=name.replace(/ in (?:an? |the )?(?:car|vehicle|engine|engine cooling circuit|cooling system|vehicle air conditioning|air conditioning|ac system)$/,"");
  const matches=edition.filter(row=>{
    const canonical=row.subject.replace(/-/g," ");
    if (subject===canonical) return true;
    if (!row.search?.named?.length || row.search.excluded.some(term=>name.includes(term))) return false;
    let rest=" "+subject+" ";
    for (const group of row.search.named) {
      const term=group.find(term=>rest.includes(" "+term+" "));
      if (!term) return false;
      rest=rest.replace(" "+term+" "," ");
    }
    return !rest.trim();
  });
  if(matches.length!==1) return;
  const row=matches[0];
  const edges=await adjacentPublished(["principle:"+row.subject],["PRODUCES"],{channel:"B2B_API",tenant});
  if(edges.length!==1) return;
  const [edge]=edges;
  if(!edge.operatingPrinciple || edge.scope!=="general" || edge.conditions.length ||
      edge.object!=="function:"+row.function || edge.statement!==row.statement) return;
  return {guidance:{title:"Operating principle",detail:edge.statement,sources:[{label:edge.name+" · revision "+edge.revision,href:edge.locator}]},
    receipt:{operation:"shared_investigation",mode:"VERIFIED_INTERPRETATION",decision:"REASONED",status:"VALIDATED",
      reason:"PUBLISHED_DEFINITION",retrievalOperations:1,evidence:[edge.id],revision:edge.revision,model:null,calls:0,tokens:0}};
}

async function reason({profile,turns}) {
  if(!["dealer","automaker","shop","retailer","supplier"].includes(profile)) throw Error("Invalid profile");
  const tenant="sandbox-"+profile;
  const trial=await prepareSharedInquiry(turns,"SERVICE_SHOP",tenant);
  if (trial.guidance.urgency!=="IMMEDIATE") {
    const direct=await definition(turns,tenant);
    if(direct) {
      direct.receipt.retrievalOperations+=trial.input?.retrievalOperations??0;
      return direct;
    }
  }
  // Give deterministic evidence, safety and published procedures first refusal.
  // At the model boundary, choose prose instead of issuing a second model plan.
  const kind=free && process.env.SCD_PROSE_FIRST==="1" && trial.input?.cognitive &&
    proseKind(turns,profile) && proseKind(trial.input.observations,profile);
  let calls=0;
  const result=await evaluateMechanicReasoningTrial(trial,{reserve:async tokens=>{
    if(kind) throw new RecoveryAgentProviderError("DEFER_TO_PROSE");
    if(tokens>6500 || calls>=2) throw new RecoveryAgentProviderError("LOCAL_BUDGET");
    calls++;
  }},false,undefined,tenant);
  const trace=result.trace ?? {};
  const evidence=trial.input?.passages?.flatMap(p=>p.assertionIds??[])??[];
  if(kind && result.issue==="DEFER_TO_PROSE") {
    let proposed;
    try { proposed=await proseFirst(trial,kind,model,free); }
    catch { proposed={trace:{calls:1,tokens:null,reason:"PROSE_UNAVAILABLE",status:"WITHHELD"}}; }
    return {guidance:proposed.guidance ?? trial.guidance,receipt:{
      operation:"shared_investigation",model,mode:"GENERAL_EXPLANATION",evidence,
      retrievalOperations:trial.input.retrievalOperations??0,adaptiveDecisions:trace.adaptiveDecisions,
      ...proposed.trace,decision:proposed.guidance?"REASONED":"FALLBACK"}};
  }
  return {guidance:result.guidance,receipt:{operation:"shared_investigation",status:trace.status??result.decision,
    mode:trace.mode??result.decision,reason:trace.reason??result.issue,decision:result.decision,
    model:calls?model:null,calls,tokens:result.usage?.unknownUsage?null:result.usage?.totalTokens??(calls?null:0),
    retrievalOperations:trace.retrievalOperations??trial.input?.retrievalOperations??0,
    evidence,skillId:trace.skillId,skillRevision:trace.skillRevision,adaptiveDecisions:trace.adaptiveDecisions}};
}
if (process.argv.includes("--seed")) seed().finally(()=>prisma.$disconnect());
else process.on("message",async input=>{
  try {process.send({id:input.id,...await reason(input)});}
  catch(error){ console.error("Specialist evaluation failed",error.name,error.code??"");process.send({id:input.id,error:true}); }
});
