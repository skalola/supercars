import assert from "node:assert/strict";
import { randomBytes, randomInt } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { inquiry, sha256 } from "./capture";

type Guidance = {title:string;detail:string;question?:string;nextChecks?:readonly string[]};
const guidanceText=(guidance:Guidance|undefined)=>guidance?
  [guidance.title,guidance.detail,guidance.question,...(guidance.nextChecks??[])].filter(Boolean).join(" "):undefined;

async function main() {
  const [runtime,questionFile,sharedFile,retrievalFile,directory]=process.argv.slice(2);
  assert.ok(runtime&&questionFile&&sharedFile&&retrievalFile&&directory);
  const db=new URL(process.env.DATABASE_URL??"");
  assert.equal(db.hostname,"127.0.0.1");
  assert.match(db.pathname,/_e2e$/);
  const domain="modules/mechanic-intelligence";
  const {prisma}=await import(resolve(runtime,"lib/prisma.ts"));
  const {createMechanicalToolSession}=await import(resolve(runtime,domain,"domain/physics/mechanical-tool-session.ts"));
  const {assessPhysicalSafety}=await import(resolve(runtime,domain,"domain/physical-safety-assessment.ts"));
  const {executableRegistry}=await import(resolve(runtime,domain,"infrastructure/knowledge/executable-relationships.ts"));
  try {
    const questionBytes=readFileSync(questionFile);
    const questionSha256=sha256(questionBytes);
    const questions=z.array(inquiry).parse(JSON.parse(questionBytes.toString()));
    const shared=readFileSync(sharedFile,"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
    const retrieval=JSON.parse(readFileSync(retrievalFile,"utf8"));
    assert.equal(shared[0].questionSha256,questionSha256);
    assert.equal(retrieval.questionSha256,questionSha256);
    assert.equal(shared.at(-1).kind,"end");
    assert.deepEqual(shared.filter(row=>row.kind==="reply").map(row=>row.inquiry),questions.map(item=>item.id));
    assert.deepEqual(retrieval.answers.map((row:{inquiry:string})=>row.inquiry),questions.map(item=>item.id));
    const registry=await executableRegistry("CONSUMER_DISPLAY");
    const mapping:Record<string,{inquiry:string;arm:string}>={};
    const blind=[];
    const receipts=[];
    for(const item of questions) {
      const turns=[...(item.history??[]),item.question];
      const sharedRow=shared.find(row=>row.inquiry===item.id);
      const retrieved=retrieval.answers.find((row:{inquiry:string})=>row.inquiry===item.id);
      const draft=sharedRow.draft.text??"";
      const start=performance.now();
      const session=item.id.startsWith("E")&&sharedRow.fields?createMechanicalToolSession({
        turns,audience:"OWNER",stage:"G",relationships:registry,allowMeasurementTools:true,
      }):undefined;
      // One request-local mechanical investigation, with deterministic objective and receipt binding.
      const objective=session?.objectives.length===1?session.objectives[0]:undefined;
      const execution=objective?session.execute({tool:"investigate",objective:objective.id}):undefined;
      const proof=execution?.status==="EXECUTED"?
        session.verifyFinding({objective:objective.id,receipt:execution.receipt.id}):undefined;
      const verified=proof?.status==="VERIFIED"||proof?.status==="MISSING_EVIDENCE"?guidanceText(proof.finding):undefined;
      const toolMs=Math.round(performance.now()-start);
      const sourceDraft=retrieved.draft?.text??draft;
      const proposedCombined=verified??guidanceText(retrieved.canonical)??sourceDraft;
      const safetyStart=performance.now();
      const admission=assessPhysicalSafety({stage:"ADMISSION",observations:turns});
      const originalPublication=assessPhysicalSafety({stage:"PUBLICATION",observations:turns,admission,draft:[draft]});
      const finalPublication=assessPhysicalSafety({stage:"PUBLICATION",observations:turns,admission,draft:[proposedCombined]});
      const combined=guidanceText(originalPublication.guidance??finalPublication.guidance)??proposedCombined;
      const safetyMs=Math.round(performance.now()-safetyStart);
      const arms=[
        ["A",draft,null],
        ["B",draft,sharedRow.fields??null],
        ["C",verified??draft,null],
        ["D",sourceDraft,null],
        ["E",combined,null],
      ] as const;
      const answers=[];
      const pending=[...arms];
      while(pending.length) {
        const [[arm,text,fields]]=pending.splice(randomInt(pending.length),1);
        const id=randomBytes(16).toString("hex");
        mapping[id]={inquiry:item.id,arm};
        answers.push({id,answer:text||"[No reply]",fields});
      }
      blind.push({inquiry:item.id,answers});
      receipts.push({inquiry:item.id,draft:sharedRow.draft,extraction:sharedRow.extraction,
        extractionStatus:sharedRow.extractionStatus,binding:sharedRow.binding,
        engineering:{execution:execution?.status??"NOT_RUN",verification:proof?.status??"NOT_RUN",proof,toolMs},
        retrieval:retrieved,
        safety:{admission:admission.receipt,original:originalPublication.receipt,final:finalPublication.receipt,safetyMs},
        changed:{tool:verified!==undefined&&verified!==draft,evidence:sourceDraft!==draft,combined:combined!==draft}});
    }
    const save=(file:string,payload:unknown)=>writeFileSync(resolve(directory,file),JSON.stringify(payload,null,2),{flag:"wx",mode:0o600});
    save("verification.json",{questionSha256,registrySize:registry.length,nativeToolLimit:0,
      deterministicToolLimitPerInquiry:1,receipts});
    save("blind.json",blind);
    save("mapping.json",mapping);
  } finally {
    await prisma.$disconnect();
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
