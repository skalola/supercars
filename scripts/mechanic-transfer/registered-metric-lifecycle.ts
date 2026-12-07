import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { getE2eEnvironment } from "../../tests/e2e/environment";
import { groundConsumer } from "../../modules/mechanic-intelligence/domain/manual-grounding";
import { replayMechanicConversation } from "../../modules/mechanic-intelligence/domain/diagnostic-investigation";
import { reviewEngineeringInquiry } from "../../modules/mechanic-intelligence/application/review-engineering-inquiry";

async function main() {
  Object.assign(process.env, getE2eEnvironment().env, {MECHANIC_KNOWLEDGE_GRAPH:"1"});
  const { prisma } = await import("../../lib/prisma");
  const { registerSource, revokeGraphSource } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/workflow");
  const { publishRegisteredMetricHeader } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/registered-metric-source");
  const { lookupAgentKnowledge } = await import("../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval");
  const bytes = readFileSync("data/mechanic-manuals/boost-units/atmosphere.hpp");
  const hash = "7a4b186acd8f47cba9f72a601ea5c3b995f6217cb4716e4c965f2ad49f61b526";
  const tenant = randomUUID();
  const question = "What is the standard atmosphere pressure unit?";
  const receipt: {stage: string; channel: "B2B_API" | "CONSUMER_DISPLAY"; editionVisible?: false; assertionId?: string; reply?: string}[] = [];
  const sources: string[] = [];
  try {
    await prisma.enterpriseOrganization.create({data:{id:tenant,slug:tenant,name:"Local lifecycle assessment",partnerType:"SERVICE_SHOP"}});
    const register = async (order: number) => {
      const source = await registerSource({code:"metric-atmosphere-" + tenant, revision:`metric-${order}-${hash}`,
        name:"Boost.Units metric atmosphere", organizationId:tenant, license:"BSL-1.0",
        rightsReference:"https://www.boost.org/LICENSE_1_0.txt",
        url:"https://github.com/boostorg/units/blob/45787015dd8c11653eb988260acf05c4af9d42e5/include/boost/units/base_units/metric/atmosphere.hpp",
        approvedUses:["STORE","INTERNAL_KNOWLEDGE_REVIEW","B2B_API","CONSUMER_DISPLAY"]});
      sources.push(source.id);
      return source;
    };
    const observe = async (stage: string, expected?: string) => {
      for (const channel of ["B2B_API","CONSUMER_DISPLAY"] as const) {
        const passage = await lookupAgentKnowledge(question,{tenant,channel});
        if (!expected) {
          assert.ok(!passage?.source.label.includes("Boost.Units metric atmosphere"));
          receipt.push({stage,channel,editionVisible:false}); continue;
        }
        assert.equal(passage?.assertionId, expected);
        const reply = channel === "B2B_API"
          ? reviewEngineeringInquiry({mode:"ENGINEERING_INQUIRY",inquiry:question},undefined,()=>passage).result.explanation
          : groundConsumer(question,replayMechanicConversation([question],{})!.guidance,passage).detail;
        assert.match(reply,/101325 Pa/);
        receipt.push({stage,channel,assertionId:expected,reply});
      }
    };
    const v1 = await register(1);
    const a = await publishRegisteredMetricHeader(v1.id,bytes);
    assert.equal(a.status,"PUBLISHED");
    assert.ok(a.competencies.includes("brake-pedal-pressure"));
    await observe("published",a.id);
    assert.notEqual((await lookupAgentKnowledge(question,{channel:"B2B_API"}))?.assertionId,a.id);
    assert.notEqual((await lookupAgentKnowledge(question,{channel:"B2B_API",tenant,provider:true}))?.assertionId,a.id);
    const v2 = await register(2);
    const b = await publishRegisteredMetricHeader(v2.id,bytes);
    await observe("second publication edition",b.id);
    await revokeGraphSource(v2.id);
    await observe("withdrawn");
    await assert.rejects(publishRegisteredMetricHeader(v2.id,bytes),/rights/);
    await publishRegisteredMetricHeader(v1.id,bytes,"ROLLBACK");
    await observe("rolled back",a.id);
    console.log(JSON.stringify({sourceHash:hash,receipt},null,2));
  } finally {
    for (const id of sources) await prisma.mechanicKnowledgeSource.updateMany({where:{id},data:{active:false}});
    await prisma.$disconnect();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
