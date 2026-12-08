import { questions } from "./public-questions.mjs";
// Isolated public development comparison. Provider arguments can call only bounded scalar arithmetic.
import { readFileSync, openSync, closeSync, writeSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
const [credential, baseline, output] = process.argv.slice(2);
const key=readFileSync(credential,"utf8").trim();
const arms=readFileSync(baseline,"utf8").trim().split("\n").map(JSON.parse).filter(r=>r.cap===850);
if(arms.some(r=>r.question!==questions[r.index]))throw Error("Use only approved public questions");
const fd=openSync(output,"wx",0o600);
const scalar={type:"function",function:{name:"arithmetic",description:"Evaluate one numeric operation. The result does not establish a physical cause.",parameters:{type:"object",properties:{operation:{type:"string",enum:["multiply","divide","subtract","add"]},left:{type:"number"},right:{type:"number"}},required:["operation","left","right"],additionalProperties:false}}};
const ledger=[];
async function call(model,reasoning_effort,messages,tools){
 const body={model,reasoning_effort,messages,include_reasoning:false,temperature:0,max_completion_tokens:850,...(tools?{tools:[scalar],tool_choice:"auto",parallel_tool_calls:false}:{})};
 const reservation=Buffer.byteLength(JSON.stringify(body))+978;
 if(reservation>7000)throw Error("Reservation exceeds test cap");
 for(;;){
  while(ledger.length && ledger[0].at<=Date.now()-60000)ledger.shift();
  if(ledger.reduce((s,v)=>s+v.count,0)+reservation<=7000)break;
  await delay(Math.max(1,ledger[0].at+60001-Date.now()));
 }
 const entry={at:Date.now(),count:reservation};ledger.push(entry);
 const response=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",redirect:"error",headers:{authorization:"Bearer "+key,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
 const payload=await response.json();entry.at=Date.now();
 if(payload.usage?.total_tokens>0)entry.count=payload.usage.total_tokens;
 if(!response.ok)throw Error("Provider HTTP "+response.status);
 return {message:payload.choices[0].message,finish:payload.choices[0].finish_reason,usage:payload.usage};
}
try{
 for(const {model,effort,index,question} of arms){
  const start=Date.now(),executions=[],calls=[];
  const messages=[{role:"system",content:"Answer the vehicle question concisely."},{role:"user",content:question}];
  let answer,finish;
  for(let round=0;round<3;round++){
   const reply=await call(model,effort,messages,round<2);
   calls.push(reply.usage);finish=reply.finish;
   const m=reply.message;
   if(!m.tool_calls?.length){answer=m.content;break;}
   messages.push({role:"assistant",content:m.content||null,tool_calls:m.tool_calls});
   for(const tool of m.tool_calls){
    let result={error:"Invalid arguments"};
    try{
     const {left,right,operation}=JSON.parse(tool.function.arguments);
     if(tool.function.name==="arithmetic" && Number.isFinite(left) && Number.isFinite(right)){
      const value={multiply:left*right,divide:left/right,subtract:left-right,add:left+right}[operation];
      if(Number.isFinite(value))result={value};
     }
    }catch{}
    executions.push({name:tool.function.name,arguments:tool.function.arguments,result});
    messages.push({role:"tool",tool_call_id:tool.id,content:JSON.stringify(result)});
   }
  }
  writeSync(fd,JSON.stringify({model,effort,index,answer,finish,executions,calls,ms:Date.now()-start})+"\n");
 }
}finally{closeSync(fd);}
