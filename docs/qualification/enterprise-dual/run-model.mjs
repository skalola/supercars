import {requestFree,modelRequest} from "../../../examples/client-sandbox/groq-semantic.mjs";
// Frozen synthetic evaluation only. Batch identical authorized snapshots, never pool tenants.
import {digest,promptFor} from "../../../examples/client-sandbox/semantic-investigation.mjs";
import {homedir} from "node:os";
import {readFileSync,appendFileSync,existsSync} from "node:fs";
import {createHash} from "node:crypto";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
const file=p=>readFileSync(p,"utf8");
const hash=p=>createHash("sha256").update(file(p)).digest("hex");
assert.equal(hash('questions.txt'),'77fb173a8e4ff27d240065caf9a796d46e6b1bb00a9fe8296760f9b0c6fdd9b3');
assert.equal(hash('inputs.jsonl'),file('input.sha').trim());
const model="openai/gpt-oss-120b";
const batches=[];
const questions=file('questions.txt').trim().split('\n');
for(const line of file('inputs.jsonl').trim().split('\n')){
 const {input,key,i}=JSON.parse(line);
 assert.equal(key,digest(input));
 assert(questions[i-1].split("|").map(x=>x.trim()).join("|").startsWith(input.turns.join("|")));
 const scope=digest([input.profile,input.facts]);
 let batch=batches.find(b=>b.scope===scope&&b.items.length<10&&!b.items.some(row=>row.i===i));
 if(!batch){batch={scope,profile:input.profile,facts:input.facts,items:[]};batches.push(batch)}
 batch.items.push({key,i,turns:input.turns});
}
console.log("batches",batches.length);
const saved=existsSync('model.jsonl')?file('model.jsonl').trim().split('\n').filter(Boolean).map(JSON.parse):[];
process.loadEnvFile(homedir()+"/.config/supercardash/enterprise-free.env");
assert.ok(process.env.GROQ_FREE_API_KEY&&!process.env.GROQ_API_KEY);
for(const batch of batches){
 const request=modelRequest(batch.profile,batch.facts,batch.items);
 const fingerprint=digest(request);
 if(saved.some(r=>r.fingerprint===fingerprint))continue;
 for(let k=0;k<5;k++){
  const start=Date.now();
  const response=await requestFree(request);
  const secs=Math.ceil(Number(response.headers.get("retry-after"))||65)+4;
  const raw=await response.json();
  console.log(new Date().toISOString(),batch.profile,batch.items.length,response.status,raw.usage?.total_tokens,raw.error?.code,response.headers.get('x-ratelimit-remaining-requests'));
  if(response.status===429){
    if(raw.error?.code==='rate_limit_exceeded' && /too large/i.test(raw.error.message)) throw Error("batch exceeds quota");
    console.log("retry",secs);
    await delay(secs*1000);continue;
  }
  if(!response.ok)throw Error(raw.error?.code??response.status);
  assert.equal(raw.model,model);
  const c=raw.choices[0];
  const record={fingerprint,model,usage:raw.usage,ms:Date.now()-start,items:batch.items,finish:c.finish_reason,content:c.message.content};
  appendFileSync('model.jsonl',JSON.stringify(record)+'\n',{mode:0o600});
  assert.equal(c.finish_reason,"stop");
  const outputs=JSON.parse(record.content);
  assert(batch.items.every(x=>outputs[x.i]));
  await delay(28000);
  break;
 }
}
