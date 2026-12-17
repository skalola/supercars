import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { sharedInquiry } from "./shared-inquiry.mjs";

const url=process.env.SCD_INTELLIGENCE_DATABASE_URL;
test("same live grant and withdrawal checks across the five B2B specialists", {
  skip:!url?.endsWith("/scd_specialists_withdrawal_e2e")
}, async ()=>{
  assert.match(url,/^postgresql:\/\/[a-zA-Z0-9_]+@127\.0\.0\.1:\d+\/scd_specialists_withdrawal_e2e$/);
  assert.ok(!process.env.GROQ_FREE_API_KEY && !process.env.SCD_APPLE_DRIVER);
  const roles=["dealer","automaker","supplier","shop","retailer"];
  const queries=[
    "What is the purpose of wheel camber?",
    "Two parallel feeds supply a common bus at steady state with no backfeed. Branch A reads 1 A. Branch B reads 2 A. Common bus reads 3 A. Which branches are contributing current?",
  ];
  const check=async active=>{
    for (const profile of roles) {
      for (const [index,q] of queries.entries()) {
        const {receipt}=await sharedInquiry(profile,[q]);
        assert.equal(receipt.calls,0);
        if(index===0) assert.equal(receipt.evidence.length,active?1:0);
        else assert.equal(Boolean(receipt.skillId),active);
        if(!active) assert.notEqual(receipt.mode,"VALIDATED_PROCEDURE");
      }
    }
  };
  await check(true);
  execFileSync(process.execPath,["--conditions=react-server","--import","tsx","-e",`
    const {prisma}=require("./lib/prisma.ts");
    const {revokeGraphSource}=require("./modules/mechanic-intelligence/infrastructure/knowledge/workflow.ts");
    (async()=>{
      const sources=await prisma.mechanicKnowledgeSource.findMany({where:{sourceType:"GRAPH_SOURCE",active:true}});
      if(sources.length!==3)throw Error("Requires a freshly seeded specialist test database");
      for (const source of sources) await revokeGraphSource(source.id);
    })().finally(()=>prisma.$disconnect())`], {env:{PATH:process.env.PATH,DATABASE_URL:url}});
  await check(false);
});
