// Matched control: replay every single-turn inquiry dispatched to prose, including
// rejected answers, under the historical structured planner without role changes.
import {readFileSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
import {homedir} from "node:os";
import assert from "node:assert/strict";
import {startSandbox} from "./server.mjs";
import {createHash} from "node:crypto";
const path=new URL("../../docs/qualification/enterprise-prose-100/", import.meta.url);
const panel=readFileSync(new URL("questions.txt",path),"utf8");
assert.equal(createHash("sha256").update(panel).digest("hex"),"c3a498a899b8418a73d72068d35510b55d2d9d09c3be2854d7aa530c1a05afeb");
const questions=panel.trim().split("\n");
const rows=readFileSync(new URL("results.jsonl",path),"utf8").trim().split("\n").map(line=>JSON.parse(line));
assert.equal(rows.length,100);
assert.ok(!process.env.SCD_PROSE_FIRST && !process.env.SCD_APPLE_DRIVER && process.env.SCD_INTELLIGENCE_DATABASE_URL);
const selected=rows.filter(row=>row.turns.some(t=>t.paired.tools.some(tool=>tool.mode==="GENERAL_EXPLANATION"&&tool.calls)));
process.loadEnvFile(homedir()+"/.config/supercardash/enterprise-free.env");
assert.ok(process.env.GROQ_FREE_API_KEY);
for (const row of selected){
  const message=questions[row.number-1];
  assert.equal(row.turns.length,1);
  assert.equal(row.turns[0].message,message);
  const id=row.profile==="dealer"?"automaker":row.profile;
  const sandbox=await startSandbox(0,{blank:true});
  let pause=0;
  try {
    const origin=sandbox.partnerOrigins[id];
    sandbox.onboarding.register(id,origin,true,row.profile);
    if(id==="automaker") assert.equal((await fetch(origin+"/import-lifetime",{method:"POST",headers:{Origin:origin}})).status,200);
    const start=performance.now();
    const {code,body}=await sandbox.pairedAgent(id).chat(message);
    assert.equal(code,200);
    const receipt=body.reply.tools.find(tool=>tool.operation==="shared_investigation");
    assert.equal(receipt?.model,"openai/gpt-oss-120b");
    console.log(JSON.stringify({number:row.number,message,profile:row.profile,reply:body.reply,elapsedMs:Math.round(performance.now()-start)}));
    pause=Math.max(8000*receipt.calls,9*(receipt.tokens??4000));
    if(receipt.reason==="PROVIDER_RATE_LIMITED") pause=65000;
  } finally {await sandbox.close();}
  if(row!==selected.at(-1)) await delay(pause);
}
