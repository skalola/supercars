// Two development cases per category. Only the scripted evidence is supplied to either arm.
import {readFileSync,appendFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fork,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const path=resolve('docs/qualification/pilot-240/development.questions.jsonl');
const text=readFileSync(path,'utf8');
assert.equal(createHash('sha256').update(text).digest('hex'),'973f4ba8abaa9aba2c1fc4aab7089fd5e08451277804adaad566c43223a56b41');
const rows=text.trim().split('\n').map(JSON.parse);
const subset=[...new Set(rows.map(x=>x.category))].flatMap(c=>rows.filter(x=>x.category===c).slice(0,2));
assert.equal(subset.length,14);
const [prose,structured,output]=process.argv.slice(2);
const env={PATH:process.env.PATH,HOME:process.env.HOME,TMPDIR:process.env.TMPDIR,
  SCD_APPLE_DRIVER:structured,SCD_INTELLIGENCE_DATABASE_URL:process.env.SCD_INTELLIGENCE_DATABASE_URL};
const worker=fork('examples/client-sandbox/intelligence-worker.cjs',[],{env,execArgv:['--conditions=react-server','--import','tsx']});
const seen=new Set(existsSync(output)?readFileSync(output,'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x).id):[]);
try{
 for(const q of subset){
  const turns=['Supplied evidence: '+q.evidence,...q.turns];
  for(const mode of ['standalone','shared']){
   const id=q.id+'/'+mode;
   if(seen.has(id))continue;
   const start=performance.now();
   let result;
   if(mode==='standalone'){
    const input=JSON.stringify({system:'Answer this automotive inquiry using supplied evidence. State missing information and safety limits. Do not invent specifications, actions or authorizations.',user:turns.join('\n'),tools:false});
    const proc=spawnSync(prose,[],{env,encoding:'utf8',input,timeout:45000});
    result=proc.status===0?JSON.parse(proc.stdout):{error:'GENERATION_FAILED'};
   }else{
    const pending=once(worker,'message',{signal:AbortSignal.timeout(65000)});
    worker.send({id,profile:'shop',turns});
    [result]=await pending;
    assert.equal(result.id,id);
   }
   appendFileSync(output,JSON.stringify({id,mode,question:q.id,evidence:'matched',model:'Apple SystemLanguageModel',costUSD:0,elapsedMs:Math.round(performance.now()-start),result})+'\n',{mode:0o600});
  }
 }
}finally{worker.kill()}
