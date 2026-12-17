// Offline adapter conformance. Every provider request terminates at the local fixture.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { resolve } from "node:path";

const [lab]=process.argv.slice(2);
assert.ok(lab,"Supply the existing isolated AI SDK lab");
const local=createRequire(resolve(lab,"package.json"));
assert.equal(local("ai/package.json").version,"6.0.343");
assert.equal(local("@ai-sdk/groq/package.json").version,"3.0.86");
const { generateText }=local("ai");
const { createGroq }=local("@ai-sdk/groq");
const model="openai/gpt-oss-20b";
const endpoint="https://api.groq.com/openai/v1/chat/completions";
const prompt="Provide one concise explanation using the reported observations.";
const input="A diagnostic observation is supplied.";
const usage={prompt_tokens:20,completion_tokens:7,total_tokens:29,completion_tokens_details:{reasoning_tokens:3}};
const payload={id:"offline-probe",model,created:1,object:"chat.completion",usage,
  choices:[{index:0,message:{role:"assistant",content:"Fixture reply."},finish_reason:"stop"}]};
const headers={"x-ratelimit-remaining-requests":"9","x-ratelimit-remaining-tokens":"6000","retry-after":"5"};

function fixture(name) {
  if(name==="invalid_json") return new Response("{ invalid",{headers:{"content-type":"application/json"}});
  if(name==="rate_limit") return Response.json({error:{message:"fixture quota",type:"rate_limit_error"}},{status:429,headers});
  if(name==="missing_usage") {
    const {usage:unused,...body}=payload;
    return Response.json(body,{headers});
  }
  return Response.json(payload,{headers});
}

async function compare(name) {
  const wire=[];
  const transport=async(url,init)=>{
    assert.equal(String(url),endpoint);
    assert.equal(init.method,"POST");
    assert.equal(new Headers(init.headers).get("authorization"),"Bearer offline-test-only");
    wire.push(JSON.parse(init.body));
    if(name==="timeout") {
      return new Promise((_,reject)=>{
        const signal=init.signal;
        if(signal.aborted) reject(signal.reason);
        else signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
      });
    }
    return fixture(name);
  };
  // The request/receipt boundary of the existing free qualification transport.
  // Application reservations, authorization and retry scheduling are outside this probe.
  const direct=async()=>{
    const response=await transport(endpoint,{method:"POST",headers:{authorization:"Bearer offline-test-only"},
      signal:AbortSignal.timeout(15),body:JSON.stringify({model,messages:[{role:"system",content:prompt},
      {role:"user",content:input}],reasoning_effort:"medium",max_completion_tokens:1200})});
    if(!response.ok) return {status:response.status,retryAfter:response.headers.get("retry-after")};
    const value=await response.json();
    return {text:value.choices[0]?.message?.content,rawUsage:value.usage,rateLimit:response.headers.get("x-ratelimit-remaining-requests")};
  };
  // No provider credentials are taken from the environment.
  const sdk=async()=>{
    const groq=createGroq({apiKey:"offline-test-only",fetch:transport});
    const result=await generateText({model:groq(model),system:prompt,prompt:input,maxOutputTokens:1200,maxRetries:0,
      abortSignal:AbortSignal.timeout(15),providerOptions:{groq:{reasoningEffort:"medium"}}});
    return {text:result.text,rawUsage:result.response.body?.usage,totalUsage:result.totalUsage,
      rateLimit:result.response.headers?.["x-ratelimit-remaining-requests"]};
  };
  const collect=async(run)=>{
    // Keep Node alive for the unref'ed AbortSignal timeout in the fixture.
    const timer=setTimeout(()=>{},500);
    try {return await run();}
    catch(error){return {error:error.name,status:error.statusCode,retryAfter:error.responseHeaders?.["retry-after"]};}
    finally {clearTimeout(timer);}
  };
  const previous=await collect(direct);
  const candidate=await collect(sdk);
  assert.equal(wire.length,2,"one attempt per arm");
  for(const request of wire) {
    assert.equal(request.model,model);
    assert.equal(request.reasoning_effort,"medium");
    assert.equal(request.max_completion_tokens??request.max_tokens,1200);
    assert.ok(!request.tools?.length);
  }
  if(name==="normal") {
    assert.equal(candidate.text,previous.text);
    assert.deepEqual(candidate.rawUsage,previous.rawUsage);
    assert.equal(candidate.rateLimit,previous.rateLimit);
  }
  if(name==="missing_usage") assert.equal(candidate.rawUsage,undefined);
  if(name==="rate_limit") {
    assert.equal(candidate.status,previous.status);
    assert.equal(candidate.retryAfter,previous.retryAfter);
  }
  if(name==="invalid_json"||name==="timeout") assert.ok(candidate.error&&previous.error);
  return {name,previous,candidate,attemptsPerArm:1,tokenLimitFields:wire.map(request=>Object.hasOwn(request,"max_completion_tokens")?"max_completion_tokens":"max_tokens")};
}

const results=[];
for(const name of ["normal","missing_usage","rate_limit","invalid_json","timeout"]) results.push(await compare(name));
console.log(JSON.stringify({fixtureRequests:results.length*2,hostedCalls:0,results},null,2));
