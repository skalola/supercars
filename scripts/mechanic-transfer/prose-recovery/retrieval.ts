import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { inquiry, localInference, proseInstruction, sha256 } from "./capture";

async function main() {
  const [runtime,questionFile,output,driver]=process.argv.slice(2);
  assert.ok(runtime&&questionFile&&output&&driver);
  const db=new URL(process.env.DATABASE_URL??"");
  assert.equal(db.hostname,"127.0.0.1");
  assert.match(db.pathname,/_e2e$/);
  assert.equal(process.env.MECHANIC_KNOWLEDGE_GRAPH,"1");
  const domain="modules/mechanic-intelligence";
  const {prisma}=await import(resolve(runtime,"lib/prisma.ts"));
  const {cognitivePassages}=await import(resolve(runtime,domain,"infrastructure/knowledge/retrieval.ts"));
  const {verifiedInterpretation}=await import(resolve(runtime,domain,"domain/verified-interpretation.ts"));
  const {presentEngineeringInquiry}=await import(resolve(runtime,domain,"domain/cognitive-guidance.ts"));
  try {
    const questionBytes=readFileSync(questionFile);
    const items=z.array(inquiry).parse(JSON.parse(questionBytes.toString()));
    const answers=[];
    for(const item of items) {
      const turns=[...(item.history??[]),item.question];
      const start=performance.now();
      const telemetry={queries:0};
      const passages=await cognitivePassages(turns,{channel:"CONSUMER_DISPLAY",provider:true,telemetry});
      const retrievalMs=Math.round(performance.now()-start);
      // A published result also needs an independent inquiry binding before it is supplied to this arm.
      const proof=verifiedInterpretation(turns,passages,"OWNER");
      const selected=proof?.selected?.filter((passage:{
        assertionIds?:string[];sourceRevision?:string;groundedObjective?:{coveredResults?:string[]};
      })=>passage.assertionIds?.length&&passage.sourceRevision&&passage.groundedObjective?.coveredResults?.length)??[];
      const draft=selected.length?localInference(driver,proseInstruction+
        " Base any evidence-dependent claim on the supplied published passages and state their scope.",
      JSON.stringify({conversation:turns,evidence:selected.map((passage:{text:string})=>passage.text)})):undefined;
      const canonical=selected.length?presentEngineeringInquiry(proof,"UNDETERMINED",turns).guidance:undefined;
      answers.push({inquiry:item.id,retrieved:passages.length,selected,queries:telemetry.queries,retrievalMs,draft,canonical,
        status:selected.length?"VERIFIED_EVIDENCE":passages.length?"NO_VERIFIED_APPLICABILITY":"NO_RETRIEVAL"});
    }
    writeFileSync(output,JSON.stringify({questionSha256:sha256(questionBytes),answers},null,2),{flag:"wx",mode:0o600});
  } finally {
    await prisma.$disconnect();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
