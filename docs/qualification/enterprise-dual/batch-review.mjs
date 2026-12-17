import {readFileSync,appendFileSync,existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {setTimeout as delay} from 'node:timers/promises';
import {reviewRequest,flash} from '../../../examples/client-sandbox/gemini-review.mjs';
import {digest} from '../../../examples/client-sandbox/semantic-investigation.mjs';
process.loadEnvFile(homedir()+"/.config/supercardash/enterprise-free.env");
const key=process.env.GEMINI_FREE_API_KEY;
assert.ok(key && process.env.GEMINI_BILLING_DISABLED==="confirmed"&&!process.env.GEMINI_API_KEY&&!process.env.GOOGLE_API_KEY);
const input=readFileSync("inputs.jsonl","utf8");
assert.equal(createHash("sha256").update(input).digest("hex"),readFileSync("input.sha","utf8").trim());
const done=new Set(existsSync('gemini.jsonl')?readFileSync('gemini.jsonl','utf8').trim().split('\n').filter(Boolean).map(l=>JSON.parse(l).trace.key):[]);
const batches=[];
for(const row of input.trim().split('\n').map(JSON.parse)){
 assert.equal(row.key,digest(row.input));
 if(done.has(row.key))continue;
 const {profile,facts}=row.input,scope=digest({profile,facts});
 let b=batches.find(b=>b.scope===scope&&b.items.length<10);
 if(!b){b={profile,facts,scope,items:[]};batches.push(b)}
 b.items.push(row);
}
for(const {items,profile,facts} of batches){
 const req=reviewRequest(items[0].input);
 req.systemInstruction.parts[0].text=req.systemInstruction.parts[0].text.replace('for item 1','for every item, keyed by the provided numeric id as a string');
 req.contents[0].parts[0].text=JSON.stringify({role:profile,authorized:facts,items:items.map(r=>({id:String(r.i),turns:r.input.turns}))});
 req.generationConfig.maxOutputTokens=10000;
 for(let attempt=0;;attempt++){
 const started=Date.now();
 const res=await fetch("https://generativelanguage.googleapis.com/v1beta/models/"+flash+":generateContent",{method:"POST",redirect:"error",signal:AbortSignal.timeout(120000),headers:{"x-goog-api-key":key,"Content-Type":"application/json"},body:JSON.stringify(req)}).catch(()=>null);
 if((!res||[503,502,504].includes(res.status))&&attempt<6){
   console.log(new Date().toISOString(),profile,res?.status??"timeout","cooldown");
   await delay(60000*Math.min(8,2**attempt));
   continue;
 }
 if(!res)throw Error("Gemini connection unavailable");
 const raw=await res.json();
 console.log(profile,items.length,res.status,raw.modelVersion,raw.error?.status,raw.error?.details?.[0]?.reason,raw.usageMetadata?.totalTokenCount);
 if(!res.ok){console.log(raw.error?.details?.find(d=>d.retryDelay)?.retryDelay);process.exit(2)}
 const c=raw.candidates?.[0];
 assert.ok(/^gemini-3\.8-flash(?:-\d+)?$/.test(raw.modelVersion)&&c?.finishReason==="STOP");
 const data=JSON.parse(c.content.parts.filter(p=>!p.thought).map(p=>p.text).join(""));
 const outputs=items.map(r=>{
 const proposal=data[r.i];assert.ok(proposal?.answer&&proposal.objective&&'safety' in proposal);
 return {proposal,trace:{model:raw.modelVersion,key:r.key,fingerprint:digest(req),batchMs:Date.now()-started,batchTokens:raw.usageMetadata.totalTokenCount}};
 });
 appendFileSync('gemini.jsonl',outputs.map(x=>JSON.stringify(x)+'\n').join(''),{mode:0o600});
 await delay(30000);break;
 }
}
