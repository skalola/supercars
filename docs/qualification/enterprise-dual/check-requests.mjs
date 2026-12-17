import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {modelRequest} from "../../../examples/client-sandbox/groq-semantic.mjs";
import {digest} from "../../../examples/client-sandbox/semantic-investigation.mjs";
const read=file=>readFileSync(file,"utf8").trim().split("\n").map(JSON.parse);
const inputs=new Map(read("inputs.jsonl").map(r=>[r.key,r.input]));
for(const b of read('model.jsonl')){
 const {profile,facts}=inputs.get(b.items[0].key);
 for(const row of b.items)assert.equal(digest({profile,facts,turns:row.turns}),row.key);
 assert.equal(digest(modelRequest(profile,facts,b.items)),b.fingerprint);
}
import {reviewRequest,flash} from "../../../examples/client-sandbox/gemini-review.mjs";
const seen=new Set();
for(const batch of read('model.jsonl'))for(const row of batch.items){
  assert(!seen.has(row.key));seen.add(row.key);
}
const reviews=new Map();
for(const row of read('gemini.jsonl')){
  assert(!reviews.has(row.trace.key)&&inputs.has(row.trace.key));
  assert.equal(row.trace.model,flash);
  reviews.set(row.trace.key,row.trace);
}
const scopes=new Map();
for(const {key,input,i} of read("inputs.jsonl")){
 assert.equal(digest(input),key);
 const {profile,facts}=input;
 const scope=digest({profile,facts});
 const chunks=scopes.get(scope)??[];
 if(!chunks.length||chunks.at(-1).length===10)chunks.push([]);
 chunks.at(-1).push({key,i,input});
 scopes.set(scope,chunks);
}
for(const items of [...scopes.values()].flat()){
 const {profile,facts}=items[0].input;
 const req=reviewRequest(items[0].input);
 req.systemInstruction.parts[0].text=req.systemInstruction.parts[0].text.replace('for item 1','for every item, keyed by the provided numeric id as a string');
 req.contents[0].parts[0].text=JSON.stringify({role:profile,authorized:facts,items:items.map(r=>({id:String(r.i),turns:r.input.turns}))});
 req.generationConfig.maxOutputTokens=10000;
 if(process.argv.includes('--partial')&&!items.some(({key})=>reviews.has(key)))continue;
 for(const {key} of items)assert.equal(reviews.get(key)?.fingerprint,digest(req));
}
console.log('Bound scenarios',seen.size,reviews.size);
if(!process.argv.includes('--partial')){
 assert.equal(seen.size,100);
 assert.equal(reviews.size,100);
}
