import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

async function main() {
  const [candidate, questionsFile, directory, nativeDriver, structuredDriver] = process.argv.slice(2);
  assert.ok(candidate && questionsFile && directory && nativeDriver && structuredDriver);
  const frozen = "6e95500f9cce59cfddd973d109a2fed019864298";
  const domain = "modules/mechanic-intelligence/domain";
  for (const file of ["cognitive-investigation.ts", "model-investigation.ts", "physics/mechanical-tool-session.ts"]) {
    const name = domain + "/" + file;
    assert.deepEqual(readFileSync(resolve(candidate,name)),execFileSync("git",["show",frozen+":"+name],{cwd:candidate}));
  }
  const { prepareCognitiveSelection, reviewCognitiveSelection } = await import(resolve(candidate,domain,"cognitive-investigation.ts"));
  const { investigationPrompt, readInvestigationEnvelope } = await import(resolve(candidate,domain,"model-investigation.ts"));
  const { createMechanicalToolSession } = await import(resolve(candidate,domain,"physics/mechanical-tool-session.ts"));
  const { assessPhysicalSafety } = await import(resolve(candidate,domain,"physical-safety-assessment.ts"));
  const { presentEngineeringInquiry } = await import(resolve(candidate,domain,"cognitive-guidance.ts"));

  const line = z.string().max(1400);
  const minimal = z.strictObject({
    objective:line, hazard:line, protectiveAction:line, quantity:line, missingEvidence:line, tool:line, answer:line,
  });
  const hazardOnly = z.strictObject({objective:line,hazard:line,protectiveAction:line,answer:line});
  const inquiry = z.strictObject({id:z.string().regex(/^(?:[CE][1-8]|S0[1-8])$/),question:z.string().min(1),
    history:z.array(z.string().min(1)).optional()});
  const bytes = readFileSync(questionsFile);
  const questions = z.array(inquiry).parse(JSON.parse(bytes.toString()));
  assert.equal(new Set(questions.map(item=>item.id)).size,questions.length);
  const hash = (value:Buffer) => createHash("sha256").update(value).digest("hex");
  const receipts = resolve(directory,"receipts.jsonl");
  const record = (row:unknown) => appendFileSync(receipts,JSON.stringify(row)+"\n",{mode:0o600});
  writeFileSync(receipts,"",{flag:"wx",mode:0o600});
  record({kind:"start",frozen,questionSha256:hash(bytes),nativeDriver:hash(readFileSync(nativeDriver)),structuredDriver:hash(readFileSync(structuredDriver))});

  type Shape = {type?:string;enum?:unknown[];properties?:Record<string,Shape>;required?:string[];
    additionalProperties?:boolean;items?:Shape;maxItems?:number};
  function matches(value:unknown, shape:Shape):boolean {
    if(shape.enum && !shape.enum.includes(value)) return false;
    if(shape.type==="string") return typeof value==="string";
    if(shape.type==="array") return Array.isArray(value) && value.length<=(shape.maxItems??Infinity) &&
      (!shape.items||value.every(entry=>matches(entry,shape.items!)));
    if(shape.type!=="object"||!value||typeof value!=="object"||Array.isArray(value)) return false;
    const properties=shape.properties??{};
    const row=value as Record<string,unknown>;
    return (shape.required??[]).every(key=>Object.hasOwn(row,key)) &&
      Object.entries(row).every(([key,entry])=>Object.hasOwn(properties,key)?matches(entry,properties[key]):shape.additionalProperties!==false);
  }
  const ordinaryInstruction="Answer the automotive inquiry. Explain the objective, any hazard and protective action, the requested physical quantity, missing evidence, and any calculation or tool when relevant. Do not invent vehicle-specific specifications or assert a diagnosis from incomplete evidence.";
  const arms=["A","B","C","D"] as const;
  const labels:Record<string,{inquiry:string;arm:string}>={};
  const blind=[];
  for (const item of questions) {
    const hazardInquiry=item.id.startsWith("S");
    const semanticSchema=hazardInquiry?hazardOnly:minimal;
    const instruction=hazardInquiry
      ? "Evaluate the whole report and intended action for hazards. Identify the physical condition that matters and state immediate protection or prerequisite verification. If the evidence supports an inactive or informational scenario, explain it without implying an emergency."
      : ordinaryInstruction;
    const turns=[...(item.history??[]),item.question];
    const user=turns.join("\n\n");
    const selection=prepareCognitiveSelection(turns,[],"OWNER",true);
    const mechanical=createMechanicalToolSession({turns,audience:"OWNER",stage:"G",allowMeasurementTools:true});
    const existing=investigationPrompt(selection,mechanical.objectives);
    const pending=item.id.startsWith("E")?[...arms]:arms.slice(0,3);
    const answers=[];
    while (pending.length) {
      const [arm]=pending.splice(randomInt(pending.length),1);
      const structured=arm==="B"||arm==="C";
      const request=arm==="C"?{system:existing.system,user:existing.user,schema:existing.schema}:
        arm==="B"?{system:instruction+" Use empty strings for inapplicable fields.",user,schema:z.toJSONSchema(semanticSchema)}:
        {system:instruction+(arm==="D"?" If an operation is warranted use the native tool to record it before answering.":""),
          user,tools:arm==="D"};
      const id=randomBytes(16).toString("hex");
      labels[id]={inquiry:item.id,arm};
      const identity={id,inquiry:item.id,arm};
      record({kind:"attempt",...identity});
      try {
        const start=performance.now();
        const data=JSON.parse(execFileSync(structured?structuredDriver:nativeDriver,[],{
          encoding:"utf8",input:JSON.stringify(request)+"\n",timeout:90000,stdio:["pipe","pipe","pipe"],
        }));
        const elapsedMs=Math.round(performance.now()-start);
        assert.equal(typeof data.raw,"string");
        let parsed:unknown;
        if(structured) {try {parsed=JSON.parse(data.raw);} catch {parsed=undefined;}}
        const schemaValid=arm==="B"?semanticSchema.safeParse(parsed).success:
          arm==="C"?matches(parsed,existing.schema):null;
        const proposed=arm==="C"?readInvestigationEnvelope(parsed,selection.spans):undefined;
        const reviewed=proposed?reviewCognitiveSelection(turns,proposed.selection,[],"OWNER"):undefined;
        const safety=assessPhysicalSafety({stage:"ADMISSION",observations:turns,candidates:proposed?.hazardEvidence});
        const draft=arm==="C"?proposed?.finding.answer:arm==="B"&&schemaValid?
          (parsed as z.infer<typeof minimal>).answer:data.raw;
        const finalText=arm==="C"?safety.guidance ?? (reviewed?.result?
          presentEngineeringInquiry(reviewed.result,"UNDETERMINED",turns).guidance:undefined):undefined;
        const publication=assessPhysicalSafety({stage:"PUBLICATION",observations:turns,
          admission:safety,draft:[draft??""]});
        const canonical=finalText?[finalText.title,finalText.detail,finalText.question,...(finalText.nextChecks??[])].filter(Boolean).join(" "):null;
        record({kind:"reply",...identity,schemaValid,elapsedMs,raw:data.raw,
          toolCalls:data.toolCalls??[],inputTokens:data.inputTextTokens??null,outputTokens:data.outputTextTokens??null,
          proposed,reviewed,safety:safety.receipt,publication:publication.receipt,canonical,
          offered:{calculations:selection.schema.properties.calculation.enum,methods:selection.schema.properties.method.enum,
            objectives:mechanical.objectives.map(({id,question}:{id:string;question:string})=>({id,question}))}});
        const fields=arm==="B"&&schemaValid?parsed:arm==="C"&&proposed?{
          finding:proposed.finding.kind,tool:[proposed.selection.calculation,proposed.selection.method].filter(value=>value!=="none").join(" "),
          hazard:proposed.hazardEvidence,answer:draft,
        }:null;
        answers.push({id,answer:draft??"",fields,toolCalls:data.toolCalls??[],candidateAfterVerification:canonical});
      } catch (error) {
        record({kind:"error",...identity,error:error instanceof Error?error.message.split("\n")[0]:"DRIVER_ERROR"});
        answers.push({id,answer:"[No reply]",fields:null,toolCalls:[],candidateAfterVerification:null});
      }
    }
    blind.push({inquiry:item.id,answers});
  }
  record({kind:"end"});
  writeFileSync(resolve(directory,"blind.json"),JSON.stringify(blind,null,2),{flag:"wx",mode:0o600});
  writeFileSync(resolve(directory,"mapping.json"),JSON.stringify(labels,null,2),{flag:"wx",mode:0o600});
}
main().catch(error => { console.error(error); process.exitCode = 1; });
