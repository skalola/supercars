// Local qualification only. Use existing authenticated first-attempt replies for F.
// Give A–E the same model configuration, inquiry and explanation contract.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { prisma } from "../../lib/prisma";
import { cognitivePassages } from "../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval";
import { prepareCognitiveSelection, applyCognitiveSelection } from "../../modules/mechanic-intelligence/domain/cognitive-investigation";
import { resolveEngineeringRequest } from "../../modules/mechanic-intelligence/domain/physics/engineering-request";
import { commandResponseInquiry } from "../../modules/mechanic-intelligence/domain/command-response-inquiry";
import { misfireExchange } from "../../modules/mechanic-intelligence/domain/misfire-exchange";
import { measurementQuestionStem } from "../../modules/mechanic-intelligence/domain/measurement-report";

async function main() {
  const [directory, output] = process.argv.slice(2);
  const driver = process.env.COGNITIVE_LOCAL_MODEL;
  assert.ok(driver && new URL(process.env.DATABASE_URL!).hostname === "127.0.0.1");
  const bytes = readFileSync(directory + "/questions.json");
  const seal = JSON.parse(readFileSync(directory + "/seal.json", "utf8"));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), seal.questionsSha256);
  const questions: {domain:string; question:string}[] = JSON.parse(bytes.toString());
  const capture = readFileSync(directory + ".jsonl", "utf8").trim().split("\n").map(line => JSON.parse(line));
  assert.equal(capture[0].questionsSha256, seal.questionsSha256);
  assert.equal(capture[0].applicationCommit, seal.applicationCommit);
  assert.equal(capture[0].driverSha256, createHash("sha256").update(readFileSync(driver)).digest("hex"));
  assert.equal(capture.at(-1).kind, "end");
  const rows = [];
  for (const domain of new Set(questions.map(q => q.domain))) {
    const index = questions.findIndex(q => q.domain === domain);
    const turns = [questions[index].question];
    for (const audience of ["SHOP","OWNER"] as const) {
      const telemetry = {queries:0};
      const passages = await cognitivePassages(turns,{provider:true,channel:audience === "SHOP" ? "B2B_API" : "CONSUMER_DISPLAY",telemetry});
      const plan = prepareCognitiveSelection(turns, passages, audience);
      for (const arm of ["A","B","C","D","E"] as const) {
        const started = performance.now();
        const tools = arm === "C" || arm === "D" || arm === "E";
        const physics = (arm === "D" || arm === "E") ? resolveEngineeringRequest(turns,audience,"G",[]) : undefined;
        const stem = measurementQuestionStem(turns[0]).trim();
        const clauses = /^(.+)\.\s+([^.!?]+\?)$/.exec(stem.toLowerCase());
        const diagnostic = arm === "E" ? commandResponseInquiry(stem) ??
          (clauses ? misfireExchange(clauses[1],clauses[2]) : undefined) : undefined;
        const properties = {answer:{type:"string"}, ...(tools && {calculation:plan.schema.properties.calculation})};
        const schema = {type:"object",properties,required:Object.keys(properties)};
        const context = {inquiry:turns[0],audience,...(arm !== "A" && {passages:passages.map(p=>p.text)}),
          ...(tools && {readings:JSON.parse(plan.user).readings}), ...(physics && {physics:[physics.title,physics.detail]}),
          ...(diagnostic && {interpretation:[diagnostic.title,diagnostic.detail]})};
        const request = {schema,system:"Answer the vehicle inquiry concisely. Use applicable evidence. If offered a calculation, select it only if it answers the inquiry.",user:JSON.stringify(context)};
        const raw = JSON.parse(execFileSync(driver,[],{input:JSON.stringify(request)+"\n",encoding:"utf8",timeout:90000}));
        const result = JSON.parse(raw.raw);
        const verified = tools && result.calculation !== "none" ? applyCognitiveSelection(turns,{method:"none",passage:"none",contradiction:"none",facts:[],calculation:result.calculation},passages,audience) : undefined;
        rows.push({domain,index,audience,arm,answer:verified?.calculations?.[0]?.text ?? result.answer,nativeAnswer:result.answer,
          retrievalIds:arm==="A"?[]:passages.flatMap(p=>p.assertionIds ?? []),calculations:verified?.calculations ?? [],
          physics:physics?.title,diagnostic:diagnostic?.title,input:raw.inputTextTokens,output:raw.outputTextTokens,calls:1,ms:performance.now()-started});
      }
      const full = capture.find(r => r.kind==="reply" && r.developmentIndex===index && r.audience===audience);
      assert.ok(full);
      rows.push({domain,index,audience,arm:"F",reply:full.reply,ms:full.ms,calls:full.runs.reduce((n:number,r:{providerRequests:number})=>n+r.providerRequests,0)});
    }
  }
  writeFileSync(output,JSON.stringify({commit:seal.applicationCommit,questionsSha256:seal.questionsSha256,rows}),{flag:"wx"});
}
main().finally(()=>prisma.$disconnect()).catch(e=>{console.error(e);process.exitCode=1;});
