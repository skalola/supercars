import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {test} from "node:test";
import {getE2eEnvironment} from "../e2e/environment";
import {installLocalCognitiveProvider} from "./local-cognitive-provider";

test("both metered services can explain unfamiliar principles without evidence, and keep computed findings traceable", async t => {
  Object.assign(process.env, getE2eEnvironment().env, {MECHANIC_KNOWLEDGE_GRAPH:"0",MECHANIC_PROCEDURAL_REUSE:"0",
    GROQ_API_KEY:"intercepted-local-only",RECOVERY_AI_MAX_TOKENS_PER_MINUTE:"100000"});
  installLocalCognitiveProvider(t);
  const {prisma} = await import("@/lib/prisma");
  const {runShopEngineeringInquiry,runConsumerMechanicReasoning} = await import("@/lib/enterprise/recovery-agent-runs");
  const org = randomUUID(), user = randomUUID();
  process.env.MECHANIC_PROVIDER_ORGANIZATIONS = org;
  const principal = {id:randomUUID(),keyId:randomUUID(),tenantId:org,name:"Local engine recovery",environment:"test" as const,
    manufacturerSlugs:["*"],scopes:["mechanic:read" as const]};
  const panel = [
    {turns:["Explain how a clutch transfers torque when its friction faces are clamped together."], expected:/friction/i, mode:"GENERAL_EXPLANATION"},
    {turns:["What role does a heat exchanger play in an automotive cooling system?"], expected:/transfer|dissipat|ambient/i, mode:"GENERAL_EXPLANATION"},
    {turns:["My engine hesitates briefly when cold. What might explain that observation?"], expected:/could|might|may|possib|can result/i,mode:"GENERAL_EXPLANATION"},
  ];
  try {
    await prisma.enterpriseOrganization.create({data:{id:org,slug:org,name:"Loopback engine evaluation",partnerType:"SERVICE_SHOP"}});
    await prisma.user.create({data:{id:user,role:"ADMIN"}});
    for (const item of panel) for (const audience of ["OWNER","SHOP"] as const) {
      const run = audience === "SHOP" ? await runShopEngineeringInquiry(principal,item.turns,"local-model",randomUUID())
        : await runConsumerMechanicReasoning({organizationId:org,actorUserId:user,idempotencyKey:randomUUID()},item.turns);
      const result = JSON.parse(JSON.stringify(run?.result ?? {}));
      console.log("RECOVERY_SERVICE",JSON.stringify({audience,turns:item.turns,run:run?.runId,calls:run?.providerRequests,
        input:run?.promptTokens,output:run?.completionTokens,status:result.reasoningTrace?.status,mode:result.reasoningTrace?.mode,
        answer:result.guidance?.detail}));
      assert.equal(result.reasoningTrace?.mode,item.mode);
      assert.equal(run?.providerRequests,1);
      assert.equal(result.reasoningTrace.status,"GENERAL_UNVERIFIED");
      assert.match(result.guidance.detail,item.expected);
      assert.deepEqual(result.guidance.sources,[]);
    }
  } finally {
    await prisma.enterpriseOrganization.deleteMany({where:{id:org}});
    await prisma.user.deleteMany({where:{id:user}});
    await prisma.$disconnect();
  }
});
