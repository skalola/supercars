import assert from "node:assert/strict";
import test from "node:test";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {startSandbox} from "./server.mjs";
import {businessCalculation,checkedProduct} from "./commercial-math.mjs";


test("half-up monetary products agree with an independent small integer oracle",async()=>{
  for (let i=0;i<1000;i++) for (const c of [100,6000,10000]) {
    const a=(i*7919)%100000, b=(i*311)%10000+1;
    assert.equal(checkedProduct(a,b,c),Math.floor((a*b+c/2)/c));
  }
  assert.throws(()=>checkedProduct(-2,50,1));
  for(const q of ["Labor 2 hours at $50/hr and 3 hours at $120/hr","Calculate labor for $75 per day for 8 hours","Labor: $200 per hour for -3 hours"]) {
    const tools=[];
    await businessCalculation("shop",q,null,tools);
    assert.equal(tools[0].status,"MISSING_EVIDENCE");
  }
});

for (const [profile,question,status] of [
 ["dealer","Open an inspection work order for DM-208","WORK_ORDER_OPENED"],
 ["automaker","Queue a service reminder for DM-101","REMINDER_QUEUED"],
 ["supplier","Create a fitment review for sample-pad-kit","REVIEW_QUEUED"],
 ["shop","Prepare a parts checklist for sample-pad-service","CHECKLIST_CREATED"]
]) test(profile+" requires approval, binds the current record and deduplicates writes",async t=>{
  const dir=await mkdtemp(join(tmpdir(),"scd-writes-"));
  const file=join(dir,"mock.sqlite");
  const sql=q=>execFileSync("sqlite3",[file,q],{encoding:"utf8"}).trim();
  const client=profile==="dealer"?"automaker":profile;
  const s=await startSandbox(0,{blank:true,[client+"DatabasePath"]:file});
  t.after(async()=>{await s.close();await rm(dir,{force:true,recursive:true});});
  s.onboarding.register(client,s.partnerOrigins[client],true,profile);
  const agent=s.pairedAgent(client);
  const preview=async()=>{
    const {body}=await agent.chat(question);
    assert.equal(body.reply.tools.at(-1)?.status,"PREVIEW",body.reply.text);
    return body;
  };
  const a=await preview();
  assert.equal((await agent.chat("cancel",a)).body.reply.tools.length,0);
  assert.equal((await agent.chat("approve",a)).code,409);
  await agent.chat("approve and change the target",await preview());
  assert.equal(sql("SELECT count(*) FROM sqlite_master WHERE name='client_action'"),"0");
  const before=await preview();
  if(client==="automaker") sql("UPDATE demo_fleet SET mileage=mileage+1");
  if(client==="supplier") await s.feeds.select(client,"withdrawn");
  if(client==="shop") sql("UPDATE shop_confirmation SET evidence=json_set(evidence,'$.status','REVOKED')");
  assert.equal((await agent.chat("approve",before)).body.reply.tools.at(-1).status,"HELD");
  if(client==="supplier") await s.feeds.select(client,"nominal");
  if(client==="shop") sql("UPDATE shop_confirmation SET evidence=json_set(evidence,'$.status','CONFIRMED')");
  for(let n=0;n<2;n++){
    const request=await preview();
    const {body}=await agent.chat("approve",request);
    assert.equal(body.reply.tools.at(-1).status,status);
    assert.equal(sql("SELECT count(*) FROM client_action"),"1");
    assert.ok(body.reply.text.includes(sql("SELECT receipt FROM client_action")));
    assert.equal((await agent.chat("approve",request)).code,409);
  }
  assert.equal((await fetch(s.partnerOrigins[client]+"/client-action",{method:"POST"})).status,401);
});

test("query current business fields independently of current measurements or publication commands",async t=>{
  const s=await startSandbox();
  t.after(()=>s.close());
  for(const [id,query,pattern] of [
    ["automaker","What percent of this current fleet is green?",/33\.33%/],
    ["supplier","What is the published application for sample-pad-kit on Touring Sport?",/sample-applications revision 1/],
    ["shop","Show the current oil service interval",/5000 miles or 12 months/],
    ["automaker","Show fleet vehicles overdue and how many miles late",/1 vehicle: 1 red/],
    ["retailer","Estimate sample-pad-kit total at 6.25% tax",/76\.50/],
    ["retailer","Estimate sample-pad-kit total at 6% tax minus an extra $5 discount",/Supply one exact/],
  ]) {
    const {body}=await s.pairedAgent(id).chat(query);
    assert.match(body.reply.text,pattern);
  }
  await s.feeds.select("retailer","soldOut");
  assert.match((await s.pairedAgent("retailer").chat("Total for sample-pad-kit plus 4% tax?")).body.reply.text,/out of stock/);
});

import {vehicleReport} from "./conversation.mjs";
test("reports resolve distinct trim names and group by the requested field",()=>{
  const rows=["2021 City XL","2023 City LX","2025 City XL"].map((model,i)=>({
    unit:"unit"+i,model,location:i?"Bay":"Depot",mileage:[5500,8200,7300][i],tier:"green",remaining:2000
  }));
  const report=q=>vehicleReport(rows,[],true,[],q);
  assert.match(report("Compare the mileage of XL inventory"),/1800 miles/);
  assert.match(report("Break down inventory by location"),/Bay: 2 vehicles, mean mileage 7750/);
});

test("projected mileage does not overwrite current health or confuse the due boundary",()=>{
  const row={unit:"DM-800",location:"Airport",model:"2020 City LX",mileage:17000,service_at_miles:18000,remaining:1000,service:"Inspection",tier:"orange"};
  const report=q=>vehicleReport([Object.freeze(row)],[],true,[],q);
  assert.match(report("Add 1000 miles"),/red, Inspection due now/);
  assert.match(report("Add 90 miles"),/orange, Inspection 910 miles remaining/);
  assert.match(report("odometer at 16000"),/green/);
  assert.equal(row.mileage,17000);
});
