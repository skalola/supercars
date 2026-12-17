import {isolatedClient} from './fixture.mjs';
import {digest} from '../../../examples/client-sandbox/semantic-investigation.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const cases=readFileSync(process.argv[2]||'questions.txt','utf8').trim().split('\n');
assert.equal(cases.length,100);
for (const [i,q] of cases.entries()){
 const profile=['automaker','dealer','supplier','retailer','shop'][Math.floor(i/20)];
 const host=await isolatedClient(profile==='dealer'?'automaker':profile,profile,q.match(/^\[(\w+)\]/)?.[1],true,true,async input=>{
   console.log(JSON.stringify({i:i+1,key:digest(input),input}));
   return {proposal:{safety:null,objective:"preflight",answer:"preflight"}};
 });
 try{
   let prior;
   for (const text of q.split('|')){
     const res=await host.agent.chat(text,prior);
     if(res.code!==200||res.body.reply.tools[0]?.operation!=='semantic_investigation')console.error(i+1,res.code,res.body.reply?.tools[0]?.operation);
     prior=res.body;
   }
   assert.deepEqual(host.writes(),[]);
 } finally {await host.close()}
}
