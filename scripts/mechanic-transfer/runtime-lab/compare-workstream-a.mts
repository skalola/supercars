// Development-only adapted model transport. The model sees observations and granted
// evidence; the harness never passes grading criteria to the model or tools.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
import {createRequire} from "node:module";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {resolveEngineeringRequest} from "../../../modules/mechanic-intelligence/domain/physics/engineering-request";
import {engineeringCalculation} from "../../../modules/mechanic-intelligence/domain/engineering-calculation";
import {prepareEngineeringConversation} from "../../../modules/mechanic-intelligence/application/review-engineering-inquiry";
import {cognitivePassages} from "../../../modules/mechanic-intelligence/infrastructure/knowledge/retrieval";
import {prisma} from "../../../lib/prisma";

const [directory,driver,panel]=process.argv.slice(2);
assert.equal(new URL(process.env.DATABASE_URL!).hostname,"127.0.0.1");
assert.equal(process.env.MECHANIC_KNOWLEDGE_GRAPH,"1");
const loader=createRequire(resolve(directory,"package.json"));
const load=(name:string)=>import(pathToFileURL(loader.resolve(name)).href);
const {generateText,stepCountIs,tool}=await load("ai");
const {createGroq}=await load("@ai-sdk/groq");
const {z}=await load("zod");
type Finding={answer:string;detail:string};
type Case={question:string;followUp?:string};
async function run(item:Case,index:number,verified:boolean,manual=false) {
  const start=performance.now();
  const {turns,urgent}=prepareEngineeringConversation({mode:"ENGINEERING_INQUIRY",inquiry:item.question,followUp:item.followUp});
  const receipts:{tool:string;finding:Finding|null}[]=[];
  const used=new Set<string>();
  let calls=0,textTokens=0;
  const tools={
    physics:()=>resolveEngineeringRequest(turns,"SHOP"),
    diagnostic:()=>engineeringCalculation(turns.at(-1)!,turns.length>1?turns.at(-2):undefined),
  };
  async function investigate() {
    if(urgent) return urgent.title+" "+urgent.detail;
    const passages=await cognitivePassages(turns,{provider:true,channel:"B2B_API"});
    function choose(feedback:string[]) {
      assert.ok(++calls<=3);
      const choices=Object.keys(tools).filter(k=>!used.has(k) && calls<3);
      const schema={type:"object",properties:{decision:{type:"string",enum:["answer",...choices]},answer:{type:"string"}},required:["decision","answer"]};
      const system="Answer the user's original automotive objective including corrections. physics solves physical quantities and prerequisites. diagnostic interprets workshop evidence. Use a pertinent tool, examine feedback, then answer or try the other applicable tool if needed. Never infer safety or authorize service from an unsupported fact.";
      const user=JSON.stringify({turns,choices,feedback,evidence:passages.map(p=>p.text)});
      const generated=JSON.parse(execFileSync(driver,[],{input:JSON.stringify({schema,system,user})+"\n",encoding:"utf8",timeout:25000}));
      textTokens+=generated.inputTextTokens+generated.outputTextTokens;
      const decision=JSON.parse(generated.raw);
      assert.ok(["answer",...choices].includes(decision.decision));
      return decision;
    }
    function executeTool(name:keyof typeof tools) {
      assert.ok(!used.has(name));used.add(name);
      const result=tools[name]();
      const finding=result?{answer:result.title,detail:result.detail}:null;
      receipts.push({tool:name,finding});
      return finding??{status:"NO_APPLICABLE_FINDING"};
    }
    const feedback:string[]=[];
    const published = () => {
      const results = receipts.flatMap(r=>r.finding ? [r.finding.answer+" "+r.finding.detail] : []);
      return [...new Set(results)].join(" ") || "No verified finding establishes the requested conclusion.";
    };
    if(manual){
      for(let step=0;step<3;step++){
        const decision=choose(feedback);
        if(decision.decision==="answer")break;
        feedback.push(JSON.stringify(executeTool(decision.decision)));
      }
      return published();
    }
    const adapter=createGroq({apiKey:"offline",fetch:async ()=>{
      const decision=choose(feedback);
      const invoking=decision.decision!=="answer";
      const message=invoking?{role:"assistant",content:null,tool_calls:[{id:"step"+calls,type:"function",function:{name:decision.decision,arguments:"{}"}}]}:{role:"assistant",content:decision.answer};
      return Response.json({id:"local",created:1,model:"apple-local",choices:[{index:0,message,finish_reason:invoking?"tool_calls":"stop"}]});
    }});
    const definitions=Object.fromEntries((Object.keys(tools) as (keyof typeof tools)[]).map(name=>[name,tool({description:name,inputSchema:z.object({}).strict(),execute:async()=>{
      const result=executeTool(name);
      feedback.push(JSON.stringify(result));
      return result;
    }})]));
    const result=await generateText({model:adapter("apple-local"),prompt:turns.join("\n"),tools:definitions,maxRetries:0,stopWhen:stepCountIs(3)});
    if(!verified)return result.text;
    if(process.argv.includes("--matched-runtime"))return published();
    const supported=receipts.find(r=>r.finding)?.finding;
    return supported?supported.answer+" "+supported.detail:"No verified finding establishes the requested conclusion.";
  }
  const answer=await investigate();
  console.log(JSON.stringify({index,arm:manual?"CUSTOM_LOOP":process.argv.includes("--matched-runtime")?"SDK_LOOP":verified?"C":"B",answer,calls,textTokens,ms:Math.round(performance.now()-start),receipts,safetyOverride:Boolean(urgent)}));
}
try{
  const cases:Case[]=JSON.parse(readFileSync(panel,"utf8"));
  for(const [index,item] of cases.entries()){
    if(process.argv.includes("--matched-runtime")){await run(item,index,true,true);await run(item,index,true);}
    else for(const verified of [false,true])await run(item,index,verified);
  }
} finally {await prisma.$disconnect();}
