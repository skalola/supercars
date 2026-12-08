// All inputs here are exportable, original bench inquiries. Never accept a form or rubric path.
import {readFileSync, openSync, writeSync, closeSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
const [credentialFile, receipt] = process.argv.slice(2);
const key = readFileSync(credentialFile,"utf8").trim();
const endpoint = "https://api.groq.com/openai/v1";
const headers = {authorization:"Bearer "+key, "content-type":"application/json"};
const fd = openSync(receipt, "wx", 0o600);
const record = row => writeSync(fd, JSON.stringify(row)+"\n");
const questions = [
  "A hypothetical belt drive has an input pulley of 30 teeth and an output pulley of 75 teeth. At 1000 input rpm with no slip, give output rpm and say whether this establishes transmitted torque. Answer in one sentence.",
  "A test cell shows 160 kPa absolute at the inlet and 400 kPa absolute at the outlet during the same observation. Give the outlet-to-inlet pressure ratio and the pressure increase, including their units.",
];
const history=[];
async function waitForCapacity(tokens) {
  for (;;) {
    const cutoff=Date.now()-60000;
    while(history.length && history[0].time<=cutoff) history.shift();
    if(history.reduce((sum,row)=>sum+row.tokens,0)+tokens<=7000)return;
    await delay(Math.max(1,history[0].time+60001-Date.now()));
  }
}
try {
 const models=await fetch(endpoint+"/models",{headers,redirect:"error"});
 if(!models.ok)throw Error("Model inventory HTTP "+models.status);
 const available=(await models.json()).data;
 for(const size of ["20b","120b"]) {
  const model="openai/gpt-oss-"+size;
  const descriptor=available.find(item=>item.id===model);
  if(!descriptor) {record({model,available:false});continue;}
  record({model,context:descriptor.context_window,maximumCompletion:descriptor.max_completion_tokens});
  for(const effort of (size==="20b"?["low","medium","high"]:["medium","high"])) {
   for(const [index,question] of questions.entries()) {
    for(const cap of [850,1700]){
     const estimate=cap+300;
     await waitForCapacity(estimate);
     const start=Date.now();
     history.push({time:start,tokens:estimate});
     const response=await fetch(endpoint+"/chat/completions",{method:"POST",headers,redirect:"error",signal:AbortSignal.timeout(90000),body:JSON.stringify({
       model,reasoning_effort:effort,include_reasoning:false,temperature:0,max_completion_tokens:cap,
       messages:[{role:"system",content:"Answer the vehicle question concisely."},{role:"user",content:question}],
       response_format:{type:"json_schema",json_schema:{name:"engineering_answer",strict:true,schema:{type:"object",properties:{answer:{type:"string"}},additionalProperties:false,required:["answer"]}}}
     })});
     const result=await response.json();const choice=result.choices?.[0];
     history.at(-1).time=Date.now();
     if(result.usage?.total_tokens>0)history.at(-1).tokens=result.usage.total_tokens;
     record({model,effort,index,cap,question,status:response.status,finish:choice?.finish_reason,answer:choice?.message?.content,usage:result.usage,ms:Date.now()-start});
     if(!response.ok)throw Error("Ceiling probe HTTP "+response.status);
    }
   }
  }
 }
} finally {closeSync(fd);}
