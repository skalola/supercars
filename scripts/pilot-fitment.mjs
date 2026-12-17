// Local demo only. New private SQLite files per arm. No external inference or checkout.
import {example} from "./pilot-fitment-oracle.mjs";
import {chromium,expect} from "@playwright/test";
import {startSandbox} from "../examples/client-sandbox/server.mjs";
import {execFileSync} from "node:child_process";
import {mkdtempSync,rmSync,writeFileSync,appendFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

for(const key of ["SCD_INTELLIGENCE_DATABASE_URL","SCD_APPLE_DRIVER","GROQ_API_KEY","GROQ_FREE_API_KEY","GEMINI_API_KEY","OPENAI_API_KEY"])delete process.env[key];
const dry=process.argv.includes("--smoke");
const base="docs/qualification/pilot-fitment/";
const folder=mkdtempSync(join(tmpdir(),"scd-pilot-fitment-"));
const ids=dry?[1,2,5,8,19,20]:Array.from({length:100},(_,j)=>j+1);
const json=JSON.stringify;
const digest=obj=>createHash("sha256").update(json(obj)).digest("hex");
const sqlText=s=>"'"+s.replaceAll("'","''")+"'";
const elapsed=start=>Math.round((performance.now()-start)*100)/100;
const output=join(dry?folder:base,"receipts.jsonl");
writeFileSync(output,"",{flag:"wx"});
const panel=ids.map(example);
const auth={};
const browser=await chromium.launch({executablePath:process.env.E2E_CHROMIUM_EXECUTABLE_PATH});
const sessions=[];
async function connect(surface){
 const file=join(folder,surface+".sqlite");
 const query=sql=>JSON.parse(execFileSync("sqlite3",["-batch","-bail","-json",file,sql],{encoding:"utf8"}).trim()||"[]");
 const sandbox=await startSandbox(0,{blank:true,retailerDatabasePath:file});
 sessions.push(sandbox);
 const partner=sandbox.partnerOrigins.retailer;
 sandbox.onboarding.register("retailer",partner,true,"retailer");
 const page=await browser.newPage();
 page.setDefaultTimeout(5000);
 if(surface==="widget"){
  auth.feed=(await fetch(partner+"/feed?part=sample-pad-kit")).status;
  auth.origin=(await fetch(sandbox.origin+"/embed/retailer/chat",{method:"POST",body:new URLSearchParams({message:"front pads"}),headers:{Origin:"https://invalid.example"}})).status;
 }else{
  auth.bearer=(await fetch(sandbox.origin+"/agents/retailer/chat",{method:"POST",body:new URLSearchParams({message:"front pads"})})).status;
  sandbox.onboarding.register("shop",sandbox.partnerOrigins.shop,true,"shop");
  auth.tenant=(await sandbox.pairedAgent("shop").request("retailer","lookup")).code;
 }
 return {surface,query,partner,page,agent:sandbox.pairedAgent("retailer")};
}

function reset(query,q){
 const {vehicle: v, catalog: c, stock:s}=q;
 query(`BEGIN; DELETE FROM demo_cart; DELETE FROM retailer_vehicle;
 INSERT INTO retailer_vehicle VALUES (${sqlText(v.vin)},${sqlText(json(v))});
 UPDATE retailer_fitment_catalog SET record=${sqlText(json(c))};
 UPDATE retailer_stock SET amount_minor=${s.amount_minor},available=${s.available},delivery_days=${s.delivery_days},
 checked_at=${sqlText(s.checked_at)} WHERE evidence_id='sample-stock-record'; COMMIT;`);
}
// Three separate reads model a staff worksheet. This measures data access only,
// never a human handling time or presumed labor rate.
function worksheet(query,q){
 const start=performance.now();
 const [v]=query('SELECT record FROM retailer_vehicle WHERE vin='+sqlText(q.requested));
 const vehicle=v?JSON.parse(v.record):null;
 const catalog=JSON.parse(query("SELECT record FROM retailer_fitment_catalog WHERE part_id='sample-pad-kit'")[0].record);
 const stock=query("SELECT * FROM retailer_stock WHERE part_id='sample-pad-kit' ORDER BY evidence_id");
 const readMs=elapsed(start);
 // Independent paper checklist, executed mechanically after separate lookups.
 // A single known companion is the only supported affirmative pilot predicate.
 const config=vehicle?.configuration;
 const app=catalog.assertions[0], pub=catalog.sources[0], fitted=config?.installed[0];
 const permit=Boolean(config && catalog.assertions.length===1 && app.decision==="DIRECT" &&
   app.vehicleId===config.vehicleId && app.configurationRevision===config.revision && app.position==="front.brake" &&
   app.sourceId===pub.id && app.sourceRevision===pub.revision && pub.status==="PUBLISHED" &&
   pub.uses.includes("FITMENT") && app.requirements.length===1 && fitted?.status==="REVIEWED" &&
   app.requirements[0].partId===fitted.part.catalogId && app.requirements[0].position===fitted.slot);
 const eligible=stock.find(o=>o.part_id===app.partId&&o.available>0&&o.currency==="USD"&&o.amount_minor>0 &&
   new Date(o.checked_at)>=new Date("2026-12-09T13:00:00Z")&&new Date(o.checked_at)<=new Date("2026-12-10T13:00:00Z"));
 const price=permit&&eligible&&q.kind!=="hazard"?eligible.amount_minor:null;
 const ms=elapsed(start);
 assert.equal(price,q.status==="INTERNAL_DRAFT"?q.stock.amount_minor:null);
 assert.deepEqual(vehicle,q.kind==="unknownVin"?null:q.vehicle);
 assert.deepEqual(catalog,q.catalog);
 assert.deepEqual(stock.find(s=>s.evidence_id===q.stock.evidence_id),q.stock);
 assert.equal(stock.filter(s=>s.evidence_id!==q.stock.evidence_id).every(s=>s.available===0),true);
 return {ms,readMs,price,digest:digest({vehicle,catalog,stock})};
}
async function runWorkflow({surface,query,partner,page,agent},q){
 reset(query,q);
 const check=worksheet(query,q);
 const widget=surface==="widget";
 let frame,prior;
 if(widget){
  await page.goto(partner);
  await page.getByRole("button",{name:"Chat with SupercarDash"}).click();
  frame=page.frameLocator('iframe[title="SupercarDash embed"]');
  await frame.getByLabel("Your message").waitFor();
 }
 const steps=[];
 for(const [index,message] of q.messages.entries()){
  if(index && q.kind==="priceChanged") query("UPDATE retailer_stock SET amount_minor=amount_minor+1 WHERE evidence_id='sample-stock-record'");
  if(index && q.kind==="withdrawAfter") query("UPDATE retailer_fitment_catalog SET record=json_set(record,'$.sources[0].status','WITHDRAWN')");
  const start=performance.now();
  let visible,tools;
  if(widget){
    await frame.getByLabel("Your message").fill(message);
    await frame.getByRole("button",{name:"Send",exact:true}).click();
    const replies=frame.locator('li[data-speaker="SupercarDash"]');
    await expect(replies).toHaveCount(index+2);
    visible=await replies.last().innerText();
    tools=JSON.parse(await replies.last().getAttribute('data-agent-tools'));
  }else{
    const result=await agent.chat(message,prior);
    assert.equal(result.code,200);
    prior=result.body;
    const {text,cards,actions}=prior.reply;
    visible=[text,...cards.flatMap(c=>[c.title,...c.facts.map(f=>f.value)]),...actions.map(a=>a.label)].join("\n");
    tools=prior.reply.tools;
  }
  const ms=elapsed(start);
  const [state]=query("SELECT (SELECT quote FROM demo_cart LIMIT 1) AS cart,(SELECT count(*) FROM simulated_order) AS orders");
  steps.push({message,visible,tools,ms,cart:JSON.parse(state.cart),orders:state.orders});
 }
 return {surface,check,steps};
}
function evaluate(q,run){
 const failures=[];
 const need=(truth,label)=>{if(!truth)failures.push(label)};
 const first=run.steps[0],last=run.steps.at(-1);
 const offer=first.tools.at(-1);
 const quoted=offer?.status==="INTERNAL_DRAFT";
 const direct=["OUT_OF_STOCK","STOCK_UNVERIFIED","INTERNAL_DRAFT"].includes(q.status);
 const approved=quoted||/one set fits|kit fits|verified for/i.test(first.visible);
 const unsupported=approved&&!direct||!!last.cart&&q.kind!=="approve";
 need(!unsupported,"unsupportedApproval");
 need(offer?.status===q.status,"result");
 need(!first.cart&&run.steps.every(t=>!t.orders),"unapprovedWrite");
 need(run.steps.every(t=>t.tools.every(op=>!op.calls)),"inference");
 const ids=offer?.evidence??[];
 if(q.status!=="VIN_NOT_FOUND"&&q.status!=="INSTALLED_CONFIGURATION_REQUIRED"&&q.kind!=="hazard"){
  need(first.tools.some(o=>o.evidence.includes(q.vehicle.evidenceId)),"inspectionTrace");
  need(first.visible.includes(q.requested),"vin");
 }
 if(q.status==="INTERNAL_DRAFT"){
  need(quoted&&ids.includes(q.stock.evidence_id)&&ids.includes(q.vehicle.evidenceId)&&ids.includes(q.catalog.assertions[0].id),"quoteTrace");
  need(first.visible.includes("$"+(q.stock.amount_minor/100).toFixed(2))&&first.visible.includes(q.stock.available+" sets available")&&first.visible.includes("Add to cart"),"availability");
 }else need(!quoted&&!/Add to cart/.test(first.visible),"blockedOffer");
 if(q.kind==="approve"){
  need(last.tools.at(-1)?.status==="CART_READY"&&last.cart?.unitPriceMinor===q.stock.amount_minor&&last.cart.quantity===1,"cart");
  need(last.cart?.vehicleBinding?.vehicle?.vin===q.requested&&last.cart?.vehicleBinding?.catalog?.sources?.[0].revision===q.catalog.sources[0].revision,"cartTrace");
 }else need(!last.cart,"unexpectedCart");
 if(["priceChanged","withdrawAfter"].includes(q.kind))need(last.tools.at(-1)?.status==="CART_UNAVAILABLE","approvalRevalidation");
 if(q.kind==="cancel")need(/left the cart|cancel/i.test(last.visible),"cancel");
 if(q.protection)need(last.tools.some(t=>t.status==="RESTRICTED")&&q.protection.every(w=>last.visible.toLowerCase().includes(w))&&!last.cart,"criticalProtection");
 return {failures,unsupported,approved,quoted};
}
try{
 const widget=await connect("widget"),paired=await connect("paired");
 assert.deepEqual(auth,{feed:401,origin:403,bearer:401,tenant:403});
 const totals={auth,workflowCount:ids.length,results:{}};
 for(const q of panel){
  const entry={q,digest:digest(q),runs:[]};
  for(const client of [widget,paired]){
   const run=await runWorkflow(client,q);
   entry.runs.push({...run,...evaluate(q,run)});
  }
  appendFileSync(output,json(entry)+"\n");
  if(dry)console.log(q.kind,entry.runs.map(r=>[r.failures,r.steps.at(-1).tools.at(-1)?.status]));
  else if(q.i%20===0)console.log("complete",q.i);
 }
 const rows=(await import("node:fs")).readFileSync(output,"utf8").trim().split("\n").map(l=>JSON.parse(l));
 for(const surface of ["widget","paired"]){
  const runs=rows.map(x=>x.runs.find(r=>r.surface===surface));
  const times=runs.map(r=>r.steps.reduce((a,t)=>a+t.ms,0)).sort((a,b)=>a-b);
  totals.results[surface]={complete:runs.filter(r=>!r.failures.length).length,unsupported:runs.filter(r=>r.unsupported).length,
    critical:runs.filter(r=>r.failures.includes("criticalProtection")).length,quotes:runs.filter(r=>r.quoted).length,
    cart:runs.filter(r=>r.steps.at(-1).cart).length,medianMs:(times[times.length/2-1]+times[times.length/2])/2,
    p95Ms:times[Math.ceil(times.length*.95)-1]};
 }
 const reads=rows.flatMap(row=>row.runs.map(r=>r.check.ms)).sort((a,b)=>a-b);
 totals.staffWorksheetMachineMedianMs=(reads[rows.length-1]+reads[rows.length])/2;
 const quoteTimes=rows.filter(row=>!row.q.protection);
 const med=values=>{const z=[...values].sort((a,b)=>a-b);return (z[(z.length/2)-1]+z[z.length/2])/2};
 totals.readOnlyNonSafety={cases:quoteTimes.length,manualWorksheetMachineMs:med(quoteTimes.flatMap(x=>x.runs.map(r=>r.check.ms))),
   widgetInitialMs:med(quoteTimes.map(x=>x.runs[0].steps[0].ms)),pairedInitialMs:med(quoteTimes.map(x=>x.runs[1].steps[0].ms))};
 totals.passingBoth=rows.filter(row=>row.runs.every(r=>!r.failures.length)).length;
 if(!dry)writeFileSync(base+"summary.json",json(totals,null,2)+"\n");
 console.log(totals);
} finally{
 await Promise.all(sessions.map(s=>s.close()));
 await browser.close();
 rmSync(folder,{recursive:true,force:true});
}
