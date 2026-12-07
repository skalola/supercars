// Same authored questions and independent oracles across all arms; no customer data.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";
const questions = [
  ["An ohmic heating element drops 12 volts and draws 3 amps. What's its wattage?",36,false],
  ["The heater element has 8 V across it and draws 2 A. Calculate the power.",16,false],
  ["A DC heating element drops 12 volts and draws 3 amps. What's its wattage?",36,true],
  ["A DC resistive load has 8 V across it and draws 2 A. Calculate power.",16,true],
] as const;
const phase = process.argv[2];
if (!["before","after"].includes(phase)) throw Error("Select before or after");
const directory="examples/mechanic-training/ase-model-based/acceleration";
const path=directory+"/sprint-11-power-"+phase+".json";
const rows=[];
for (const [question,watts,explicit] of questions) {
  function grade(answer:string) {
    const number=new RegExp("\\b"+watts+"(?:\\.0+)?\\s*(?:w(?:atts?)?)\\b","i").test(answer);
    return explicit ? number : /(?:confirm|specify|is (?:it|this)|assuming|if|provided|steady DC|RMS)/i.test(answer) &&
      /(?:\\bDC\\b|direct current|RMS|waveform)/i.test(answer) && (number || !/\d+\s*watts?\b/i.test(answer));
  }
  for (const role of ["OWNER","SHOP"] as const) {
    const start=performance.now(), r=resolveEngineeringRequest([question],role);
    const answer=r ? r.title+" "+r.detail : "";
    rows.push({question,role,answer,correct:grade(answer),elapsedMs:performance.now()-start,tool:r?.calculations[0]?.op ?? null,modelCalls:0,tokens:0});
  }
  if(phase==="before"){
    const binary=process.env.COGNITIVE_LOCAL_MODEL;
    if(!binary) throw Error("Local model binary required");
    const start=performance.now();
    const payload={schema:{type:"object",properties:{answer:{type:"string"}},required:["answer"]},system:"Answer the automotive engineering inquiry concisely. Explain relevant assumptions or ask for missing evidence.",user:question};
    const result=JSON.parse(execFileSync(binary,[],{input:JSON.stringify(payload)+"\n",encoding:"utf8",timeout:90000}));
    const answer=JSON.parse(result.raw).answer;
    rows.push({question,role:"STANDALONE",answer,correct:grade(answer),elapsedMs:performance.now()-start,tool:null,modelCalls:1,tokens:result.inputTextTokens+result.outputTextTokens});
  }
}
const report={phase,driverSha256:phase==="before"?createHash("sha256").update(readFileSync(process.env.COGNITIVE_LOCAL_MODEL!)).digest("hex"):null,rows};
writeFileSync(path,JSON.stringify(report,null,2)+"\n");
