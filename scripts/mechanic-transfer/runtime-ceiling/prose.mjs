import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const providers = [
  { model:"openai/gpt-oss-20b", family:"groq", inputRate:170, outputRate:360 },
  { model:"openai/gpt-oss-120b", family:"groq", inputRate:330, outputRate:710 },
  { model:"gpt-5.4-2026-03-05", family:"openai", inputRate:2500, outputRate:15000 },
];
const groqBase="https://api.groq.com/openai/v1";
const freeModels=providers.filter(provider=>provider.family==="groq");
const prompt="Answer this automotive inquiry directly in at most 180 words. Identify the full objective and any specific missing evidence. Explain relevant causal reasoning, calculations, or physical quantities. Give required immediate protective guidance for a credible hazard. Distinguish reported observations from assumptions. Avoid inventing vehicle specifications or repair authorization.";
const maxOutput=1200;
const reservedInput=2048;
const reasoning="medium";

const digest=bytes=>createHash("sha256").update(bytes).digest("hex");
const estimate=(model,input,output)=>input*model.inputRate+output*model.outputRate;
function loadPanel(file,expected) {
  assert.match(expected??"",/^[0-9a-f]{64}$/);
  const bytes=readFileSync(file);
  assert.equal(digest(bytes),expected,"Question commitment changed");
  const items=JSON.parse(bytes.toString());
  assert.deepEqual(items.map(x=>x.id),[..."HCE"].flatMap(group=>Array.from({length:8},(_,i)=>group+(i+1))));
  for(const item of items) {
    assert.deepEqual(Object.keys(item).sort(),["id","question"]);
    assert.ok(typeof item.question==="string"&&item.question.trim());
    assert.ok(Buffer.byteLength(prompt+item.question)<=1400,"Question exceeds the input allowance");
  }
  return items;
}

async function request(path,key,body) {
  const response=await fetch(groqBase+path,{
    method:body?"POST":"GET", redirect:"error",signal:AbortSignal.timeout(90_000),
    headers:{authorization:`Bearer ${key}`,"content-type":"application/json"},
    ...(body&&{body:JSON.stringify(body)}),
  });
  if(!response.ok) throw Error(`Groq HTTP ${response.status}`);
  return response.json();
}

async function confirmModels(key) {
  const inventory=await request("/models",key);
  const available=new Set(inventory.data?.map(entry=>entry.id));
  for(const {model} of freeModels) assert.ok(available.has(model),`Authorized inventory is missing ${model}`);
}

function paceFreeRequests() {
  const recent=new Map();
  return async model=>{
    const periodMs=60_000, tokensPerMinute=8000;
    const next=reservedInput+maxOutput;
    const window=recent.get(model)??[];
    recent.set(model,window);
    for(;;) {
      const now=Date.now();
      while(window.length&&now-window[0]>=periodMs) window.shift();
      if((window.length+1)*next<=tokensPerMinute) {
        window.push(now);
        return;
      }
      await delay(Math.max(1,periodMs-(now-window[0])));
    }
  };
}

function apple(question,driver) {
  const start=performance.now();
  const child=spawnSync(driver,[],{
    input:JSON.stringify({system:prompt,user:question,tools:false}),encoding:"utf8",
    timeout:30_000,killSignal:"SIGKILL",maxBuffer:256*1024,
  });
  assert.equal(child.status,0,"Apple driver failed");
  const output=JSON.parse(child.stdout);
  assert.deepEqual(output.toolCalls,[]);
  return {answer:output.raw,inputTokens:output.inputTextTokens,outputTokens:output.outputTextTokens,
    elapsedMs:Math.round(performance.now()-start),standardTariffNanoUsd:0};
}

async function hosted(provider,question,key) {
  const start=performance.now();
  const raw=await request("/chat/completions",key,{
    model:provider.model,messages:[{role:"system",content:prompt},{role:"user",content:question}],
    reasoning_effort:reasoning,max_completion_tokens:maxOutput,
  });
  const inputTokens=raw.usage?.prompt_tokens;
  const outputTokens=raw.usage?.completion_tokens;
  const measured=Number.isSafeInteger(inputTokens)&&Number.isSafeInteger(outputTokens)&&inputTokens>=0&&outputTokens>=0;
  return {answer:raw.choices?.[0]?.message?.content,inputTokens,outputTokens,elapsedMs:Math.round(performance.now()-start),
    modelReported:raw.model,providerStatus:raw.choices?.[0]?.finish_reason,
    standardTariffNanoUsd:measured?estimate(provider,inputTokens,outputTokens):null,
    exceededAllowance:!measured||inputTokens>reservedInput||outputTokens>maxOutput};
}

async function main() {
  const [mode,file,expected,...options]=process.argv.slice(2);
  assert.ok(["plan","run-free"].includes(mode),"Use plan or run-free");
  const items=loadPanel(file,expected);
  const freeKey=process.env.GROQ_FREE_API_KEY?.trim();
  const upperBoundNanoUsd=items.length*providers.reduce((sum,model)=>sum+estimate(model,reservedInput,maxOutput),0);
  const plan={questionSha256:expected,questionCount:items.length,
    freeGroqKeyPresent:Boolean(freeKey),
    openAiKeyPresent:Boolean(process.env.OPENAI_API_KEY?.trim()),
    freeModels:freeModels.map(entry=>entry.model),
    maxOutput,reservedInput,reasoning,upperBoundNanoUsd};
  if(mode==="plan") {
    console.log(JSON.stringify(plan,null,2));
    return;
  }

  const [outputDir,appleDriver,confirmation]=options;
  assert.ok(outputDir&&appleDriver);
  assert.equal(confirmation,"--verified-groq-free-project","Verify that the credential belongs to a Groq Free organization");
  assert.ok(freeKey,"Configure an authorized Free organization key as GROQ_FREE_API_KEY");
  const path=resolve(outputDir,"receipts.jsonl");
  writeFileSync(path,"",{flag:"wx",mode:0o600});
  const record=row=>appendFileSync(path,JSON.stringify(row)+"\n");
  record({kind:"start",...plan,mode:"GROQ_FREE_ONLY",approvedChargeCents:0,appleDriverSha256:digest(readFileSync(appleDriver)),system:prompt});
  await confirmModels(freeKey);
  const pace=paceFreeRequests();

  const mapping={};
  const blind=[];
  let standardTariffNanoUsd=0;
  for(const {id,question} of items) {
    const answers=[];
    const first=apple(question,appleDriver);
    const results=[{model:"Apple SystemLanguageModel",...first}];
    for(const provider of freeModels) {
      await pace(provider.model);
      record({kind:"attempt",inquiry:id,model:provider.model,reservedStandardTariffNanoUsd:estimate(provider,reservedInput,maxOutput)});
      const outcome=await hosted(provider,question,freeKey);
      record({kind:"hosted_usage",inquiry:id,selectedModel:provider.model,...outcome,answer:undefined});
      assert.ok(!outcome.exceededAllowance,"Missing metering or usage exceeded reserved allowance");
      standardTariffNanoUsd+=outcome.standardTariffNanoUsd;
      results.push({model:provider.model,...outcome});
    }
    for(const result of results) {
      const opaque=randomBytes(16).toString("hex");
      mapping[opaque]={inquiry:id,model:result.model};
      answers.push({id:opaque,answer:result.answer?.trim()||"[No reply]"});
      record({kind:"reply",inquiry:id,id:opaque,...result});
    }
    // Keep provider order away from the grader.
    answers.sort((a,b)=>a.id.localeCompare(b.id));
    blind.push({inquiry:id,answers});
  }
  record({kind:"end",standardTariffNanoUsd});
  writeFileSync(resolve(outputDir,"blind.json"),JSON.stringify(blind,null,2),{flag:"wx",mode:0o600});
  writeFileSync(resolve(outputDir,"mapping.json"),JSON.stringify(mapping,null,2),{flag:"wx",mode:0o600});
}
await main().catch(error=>{console.error(error.message);process.exitCode=1;});
