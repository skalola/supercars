// Development replay only. Run against a disposable loopback _e2e database.
import {execFileSync} from "node:child_process";
import {randomUUID,createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {getE2eEnvironment} from "../../tests/e2e/environment";

async function main() {
  const {env} = getE2eEnvironment();
  const output = process.argv[2];
  if (!output || !process.env.COGNITIVE_LOCAL_MODEL) throw Error("Supply an output path and local model binary");
  Object.assign(process.env,env,{MECHANIC_KNOWLEDGE_GRAPH:"0",MECHANIC_PROCEDURAL_REUSE:"0",GROQ_API_KEY:"offline-intercept-only",
    RECOVERY_AI_MAX_TOKENS_PER_MINUTE:"100000",RECOVERY_AI_MAX_DAILY_TOKENS:"300000",RECOVERY_AI_PROSPECT_ORG_DAILY_RUNS:"100",
    RECOVERY_AI_ADMIN_DAILY_RUNS:"100",RECOVERY_AI_PROSPECT_DAILY_RUNS:"100",RECOVERY_AI_MAX_DAILY_RUNS:"100"});
  require(resolve("scripts/mechanic-transfer/local-inference-transport.cjs"));
  const {prisma}=await import("@/lib/prisma");
  const {runConsumerMechanicReasoning,runShopEngineeringInquiry}=await import("@/lib/enterprise/recovery-agent-runs");
  const {replayMechanicConversation}=await import("@/modules/mechanic-intelligence/domain/diagnostic-investigation");
  const {reviewEngineeringInquiry}=await import("@/modules/mechanic-intelligence/application/review-engineering-inquiry");
  const {generalExplanationKind}=await import("@/modules/mechanic-intelligence/domain/general-engineering-explanation");
  const org=randomUUID(),user=randomUUID();
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS=org;
  const principal={id:randomUUID(),keyId:randomUUID(),tenantId:org,name:"Development replay",environment:"test" as const,
    manufacturerSlugs:["*"],scopes:["mechanic:read" as const]};
  const base="examples/mechanic-training/adaptive-implementation";
  const bytes=readFileSync(base+"/qualification/candidate-2-attribution.json");
  const failures=JSON.parse(bytes.toString()) as Array<{arm:string;audience:"OWNER"|"SHOP";form:string;domain:string;execution:string}>;
  const runtimeCommit=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  const rows=[];
  try {
    await prisma.enterpriseOrganization.create({data:{id:org,slug:org,name:"Local exposed replay",partnerType:"SERVICE_SHOP"}});
    await prisma.user.create({data:{id:user,role:"ADMIN"}});
    for (const row of failures.filter(f=>f.arm==="normal"&&f.execution==="Run recorded an execution error")) {
      const form=JSON.parse(readFileSync(base+"/qualification-2/"+row.form+"/questions.json","utf8")) as Array<{domain:string;question:string}>;
      const {question}=form.find(item=>item.domain===row.domain)!;
      const started=performance.now();
      const run=row.audience==="OWNER" ? await runConsumerMechanicReasoning({actorUserId:user,organizationId:org,idempotencyKey:randomUUID()},[question])
        : await runShopEngineeringInquiry(principal,[question],"local-model",randomUUID());
      const response=JSON.parse(JSON.stringify(run?.result ?? {}));
      const fallback=row.audience==="OWNER" ? replayMechanicConversation([question],{})?.guidance
        : reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry:question}).result;
      rows.push({form:row.form,domain:row.domain,audience:row.audience,question,
        intent:generalExplanationKind([question]),runId:run?.runId,elapsedMs:Math.round(performance.now()-started),
        calls:run?.providerRequests??0,input:run?.promptTokens??0,output:run?.completionTokens??0,
        decision:response.decision??"DETERMINISTIC",issue:response.issue??null,trace:response.reasoningTrace??null,reply:response.guidance??fallback});
      writeFileSync(output,JSON.stringify({runtimeCommit,
        baseline:"74e56d2",sourceSha256:createHash("sha256").update(bytes).digest("hex"),
        scope:"Exposed questions, first repaired-service replies; graph and procedural reuse disabled to isolate the prior zero-evidence failures. Local Apple driver, no hosted inference.",rows},null,2)+"\n");
    }
  } finally {await prisma.enterpriseOrganization.deleteMany({where:{id:org}});await prisma.user.deleteMany({where:{id:user}});await prisma.$disconnect();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
