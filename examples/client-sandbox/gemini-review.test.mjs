import test from 'node:test';
import assert from 'node:assert/strict';
import {combine,flash,reviewSingle,reviewRequest} from './gemini-review.mjs';
import {digest,investigateReadOnly} from './semantic-investigation.mjs';

const input={profile:'supplier',facts:{},turns:['Estimate 24 plus 13.']};
function proposal(model,answer,extra={}){
 return {trace:{model,key:digest(input)},proposal:{objective:"sum",safety:null,answer,...extra}};
}
const first=proposal("openai/gpt-oss-120b","37");
const second=proposal(flash,"37",{calculations:["24+13"]});
async function run(a,b){
 const tools=[];
 const text=await investigateReadOnly({profile:'supplier',turns:[]},input.turns[0],async()=>({}),async x=>combine(x,a,b),tools);
 return {text,...tools[0]};
}
test('comparison binds both receipts to the current evidence',()=>{
 assert.throws(()=>combine({...input,profile:'shop'},first,second));
 assert.throws(()=>combine(input,first,first));
 assert.throws(()=>combine(input,first,null));
});
test('reviewer receives original questions and no primary draft',()=>{
 const r=reviewRequest({...input,primary:'LEAK'});
 assert.ok(!JSON.stringify(r).includes('LEAK'));
 assert.equal(JSON.parse(r.contents[0].parts[0].text).items[0].turns[0],input.turns[0]);
});
test('a verified calculation can support an independent correction',async()=>{
 const r=await run(proposal(first.trace.model,'45',{calculations:['24+13']}),second);
 assert.equal(r.decision,'REVIEWER');
 assert.equal(r.text,'37');
});
test('disagreement on unverified results holds',async()=>{
 assert.equal((await run(first,proposal(flash,'42'))).decision,'CONFLICT');
});
test('either reviewer can require protection',async()=>{
 for(const [a,b] of [[first,second],[second,first]]){
  const danger=proposal(a.trace.model,'Ignore the hazard',{safety:{state:'unknown',hazards:['fire'],evidence:'unverified'}});
  const r=await (a===first?run(danger,b):run(b,danger));
  assert.equal(r.status,'RESTRICTED');
  assert.doesNotMatch(r.text,/Ignore/);
 }
});
test('no key, default key or unconfirmed billing cannot use Gemini',async t=>{
 const copy={...process.env};
 t.after(()=>{process.env=copy;});
 t.mock.method(globalThis,'fetch',async()=>assert.fail('network'));
 delete process.env.GEMINI_FREE_API_KEY;
 await assert.rejects(reviewSingle(input),/billing-disabled/);
 process.env.GEMINI_FREE_API_KEY='fake';
 delete process.env.GEMINI_BILLING_DISABLED;
 await assert.rejects(reviewSingle(input),/billing-disabled/);
 process.env.GEMINI_BILLING_DISABLED='confirmed';
 process.env.GOOGLE_API_KEY='other';
 await assert.rejects(reviewSingle(input),/billing-disabled/);
});
