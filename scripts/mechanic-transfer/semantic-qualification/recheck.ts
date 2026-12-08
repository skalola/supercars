import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

async function main() {
  const [candidate,questionsPath,receiptsPath]=process.argv.slice(2);
  assert.ok(candidate && questionsPath && receiptsPath);
  const {createMechanicalToolSession}=await import(resolve(candidate,
    "modules/mechanic-intelligence/domain/physics/mechanical-tool-session.ts"));
  const questions=new Map<string,string[]>(JSON.parse(readFileSync(questionsPath,"utf8"))
    .map(({id,question,history=[]}:{id:string;question:string;history?:string[]})=>[id,[...history,question]]));
  const rows=readFileSync(receiptsPath,"utf8").trimEnd().split("\n").map(line=>JSON.parse(line));
  assert.equal(rows.at(-1).kind,"end");
  const result=[];
  for (const row of rows.filter(item=>item.kind==="reply"&&item.arm==="C")) {
    const turns=questions.get(row.inquiry);
    assert.ok(turns);
    const session=createMechanicalToolSession({turns,audience:"OWNER",stage:"G",allowMeasurementTools:true});
    const objective=row.proposed?.mechanicalObjective;
    const tool=typeof objective==="string"&&objective!=="none"?session.execute({tool:"investigate",objective}):undefined;
    const proof=tool?.status==="EXECUTED"?session.verifyFinding({objective,receipt:tool.receipt.id}):undefined;
    const hazards=row.schemaValid?JSON.parse(row.raw).hazardEvidence:[];
    result.push({inquiry:row.inquiry,
      hazardEntries:hazards.length,
      missingHazardSegment:hazards.filter((entry:string)=>entry.split("|").length!==3).length,
      safetyRoles:row.safety.checkedCandidates.length,
      tool:tool?.status??null,proof:proof?.status??null,
      eligibleToPublish:proof?.status==="VERIFIED"&&session.objectives.length===1&&row.proposed?.finding.kind==="ENGINEERING_RESULT",
      selectionVerification:row.reviewed?.status??null});
  }
  console.log(JSON.stringify(result,null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
