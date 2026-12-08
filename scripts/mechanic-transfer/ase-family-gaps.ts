// Offline analysis. A correct answer is separate from proof that a specific
// knowledge record was retrieved or that the entire task is supported.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { aseSourcingPlan } from "../../modules/benchmarking/domain/ase-sourcing-plan";
import { prepareEducationalChapter } from "../../modules/benchmarking/domain/educational-chapter";
import meters from "../../examples/engineering-chapters/basic-motor-control-meters.json";
import controls from "../../examples/engineering-chapters/model-process-control-feedback.json";
import grades from "../../examples/mechanic-training/ase-model-based/acceleration/sprint-1-application-grades.json";
import leads from "../../examples/mechanic-training/ase-model-based/acquisition-leads.json";

const plan = aseSourcingPlan();
const matrix = JSON.parse(gunzipSync(readFileSync("examples/mechanic-training/ase-model-based/coverage.json.gz")).toString()) as {
  tasks: {task:string; evidence:string[]}[];
  evidence: Record<string,{kind:string; relationship?:string; hypotheses?:string[]; checks?:{id:string; safety:string}[]; scope?:string; architectures?:string[]}>
};
const mapped = new Map(matrix.tasks.map(r => [r.task,r.evidence]));
const editions = [meters,controls].map(prepareEducationalChapter);
const transfer: Record<string,string[]> = {
  A1:["diagnostic-test-conditions","sealing-and-leak-paths"], A2:["command-and-feedback"],
  A3:["torque-transfer"], A4:["stored-energy-and-isolation"], A5:["dimensional-measurement"],
  A6:["loaded-electrical-circuits"], A7:["command-and-feedback"], A8:["diagnostic-test-conditions","combustion-and-mixture"],
};
const tasks = plan.tasks.map(t => {
  const evidence = mapped.get(t.id);
  if (!evidence) throw Error("Missing matrix entry: "+t.id);
  const chapterClaims = editions.flatMap(({chapter}) => chapter.claims.filter(c => c.taskIds.includes(t.id))
    .map(c => chapter.sourceCode+"/"+c.key));
  const sourceLeads = leads.filter(s=>s.task===t.id).map(s=>s.id);
  const inquiries = grades.rows.filter(r=>r.task===t.id).map(r=>({audience:r.audience,correct:r.correct,traceIds:r.retrievedIds}));
  return {id:t.id,primary:t.principles[0],families:t.principles,decision:t.decision,evidence,chapterClaims,sourceLeads,inquiries,
    sourceStatus: chapterClaims.length ? "REGISTERED_EDITION_VERIFIED" : evidence.length || sourceLeads.length ? "CANDIDATE_SOURCE_IDENTIFIED" : "UNMAPPED",
    support:evidence.length || chapterClaims.length ? "PARTIAL" : "UNESTABLISHED"};
});
if (new Set(tasks.map(t => t.id)).size !== matrix.tasks.length || leads.some(lead => !mapped.has(lead.task))) {
  throw Error("Family inventory and source register disagree on task identifiers");
}
const families = plan.batches.map(batch => {
  const linked = tasks.filter(t=>t.families.includes(batch.principle));
  const ids = [...new Set(linked.flatMap(t=>t.evidence))].sort();
  const domainCases = Object.entries(transfer).filter(([,families])=>families.includes(batch.principle)).map(([domain])=>domain+"-transfer");
  const transferGrades = grades.rows.filter(r=>domainCases.includes(r.task));
  return {family:batch.principle,linkedTasks:linked.length,primaryTasks:batch.primaryTasks,
    missingPrimary:linked.filter(t=>t.primary===batch.principle && t.support==="UNESTABLISHED").map(t=>t.id),
    qualification: {
      partialTaskIds: linked.filter(t=>t.support==="PARTIAL").map(t=>t.id),
      sufficientTaskIds: [],
      retrievedInquiries: linked.flatMap(t=>t.inquiries.filter(r=>r.traceIds.length).map(r=>({task:t.id,...r}))),
      correctInquiries: linked.flatMap(t=>t.inquiries.filter(r=>r.correct).map(r=>({task:t.id,audience:r.audience}))),
    },
    applicability: ids.filter(id=>matrix.evidence[id].scope || matrix.evidence[id].architectures?.length),
    acquisitionNeed:batch.sourceBrief, relationships:ids.filter(id=>matrix.evidence[id].relationship),
    diagnosticFamilies:ids.filter(id=>matrix.evidence[id].hypotheses?.length),
    procedures:ids.flatMap(id=>matrix.evidence[id].checks?.map(c=>({evidence:id,check:c.id,safety:c.safety})) ?? []),
    transfer:transferGrades.map(r=>({case:r.task,audience:r.audience,observedFailure:r.primaryFailure})),
    familiarCorrect:linked.flatMap(t=>t.inquiries).filter(r=>r.correct).length};
});
console.log(JSON.stringify({policy:"Offline family inventory. Source status and support are independent. Inquiry results apply to the tested prompt only. Family membership conveys no additional permissions or vehicle fit.",
  coverageFile:"coverage.json.gz", chapterEditions:editions.map(({chapter,digest})=>({code:chapter.sourceCode,digest,uses:["INTERNAL_KNOWLEDGE_REVIEW"],claims:chapter.claims})), leads,tasks,families}));
