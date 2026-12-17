import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { homedir } from 'node:os';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const dir=new URL('../../docs/qualification/enterprise-100-integrated/',import.meta.url);
const raw=readFileSync(new URL('questions.txt',dir),'utf8');
assert.equal(createHash('sha256').update(raw).digest('hex'),'9a5552ea4c06f2fb90ffe5732759d6d4e2fb4ccd4d51acea31881d746cbad486');
const [context,...lines]=readFileSync(new URL('comparison.txt',dir),'utf8').trim().split('\n');
assert.deepEqual(lines,raw.trim().split('\n').map((q,i)=> (i+1)+'. '+q));
process.loadEnvFile(homedir()+'/.config/supercardash/enterprise-free.env');
assert.ok(process.env.GROQ_FREE_API_KEY);
for (let start=0;start<100;start+=20) {
  const role=['vehicle manufacturer','dealer','parts manufacturer','parts retailer','service shop'][start/20];
  let r;
  for(let attempt=0;attempt<3;attempt++){
    r=await fetch('https://api.groq.com/openai/v1/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+process.env.GROQ_FREE_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:'openai/gpt-oss-120b',temperature:0,reasoning_effort:'low',include_reasoning:false,max_completion_tokens:2600,
        messages:[{role:'user',content:[context,'This batch is for the '+role+'. Only answer these 20 cases, preserving their original numbers.',...lines.slice(start,start+20)].join('\n')}]}),signal:AbortSignal.timeout(60000)});
    if(r.status!==429) break;
    await delay(Math.max(61000,1000*Number(r.headers.get('retry-after')||0)||0));
  }
  assert.equal(r.status,200);
  const {model,usage,choices}=await r.json();
  console.log(JSON.stringify({role,model,usage,finish:choices[0].finish_reason,answers:choices[0].message.content}));
  if(start<80) await delay(Math.max(18000,usage.total_tokens*9));
}
