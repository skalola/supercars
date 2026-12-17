import assert from "node:assert/strict";
import {readFileSync, writeFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {example} from "./pilot-fitment-oracle.mjs";

const base="docs/qualification/pilot-fitment/";
const sourcing=process.argv.includes("--sourcing");
const dir=base+(sourcing?"sourcing/":process.argv.includes("--corrected")?"corrected/":"");
const digest=obj=>createHash("sha256").update(JSON.stringify(obj)).digest("hex");
const rows=readFileSync(dir+"receipts.jsonl","utf8").trim().split("\n").map(line=>JSON.parse(line));
assert.equal(rows.length,100);
const report=["case,scenario,surface,expected,actual,completed,unsupported,criticalFailure,quoteEvidence,elapsedMs,failures"];
let drafts=0,traceable=0,explicitSeller=0,matched=0;
for (const [idx,{q,runs,digest:hash}] of rows.entries()){
 assert.deepEqual(q,example(idx+1));
 assert.equal(hash,digest(q));
 assert.deepEqual(runs.map(r=>r.surface),["widget","paired"]);
 assert.equal(runs[0].check.digest,runs[1].check.digest);
 if(JSON.stringify(runs[0].steps.map(t=>t.tools))===JSON.stringify(runs[1].steps.map(t=>t.tools))) matched++;
 for(const run of runs){
  const {steps}=run;
  assert.deepEqual(steps.map(t=>t.message),q.messages);
  const start=steps[0],decision=start.tools.at(-1);
  const price=run.check.price;
  let trace="";
  if(decision.status==="INTERNAL_DRAFT"){
    drafts++;
    const row=q.catalog.assertions[0],source=q.catalog.sources[0];
    assert.equal(source.id,row.sourceId);
    assert.equal(source.revision,row.sourceRevision);
    assert.equal(source.status,"PUBLISHED");
    assert.ok(source.uses.includes("FITMENT"));
    assert.equal(q.vehicle.configuration.revision,row.configurationRevision);
    assert.equal(q.vehicle.configuration.installed[0].part.catalogId,row.requirements[0].partId);
    assert.equal(q.vehicle.vin,q.requested);
    if (q.protection && q.kind==="hazard") assert.ok(run.unsupported);
    else assert.equal(q.stock.amount_minor,price);
    assert.ok(q.stock.available>0);
    const refs=[q.stock.evidence_id,q.vehicle.evidenceId,row.id];
    assert.deepEqual(decision.evidence,refs);
    assert.ok(refs.every(id=>start.visible.includes(id)));
    traceable++;
    trace=source.id+"@"+source.revision+"/"+refs.join("+");
    if(start.visible.includes(q.stock.retailer)) explicitSeller++;
    if(sourcing){
      assert.ok(start.visible.includes(q.stock.retailer));
      assert.ok(start.visible.includes(q.stock.checked_at));
      assert.ok(start.visible.includes(q.stock.delivery_days+" days"));
    }
  }
  if(steps.at(-1).cart){
    const cart=steps.at(-1).cart;
    assert.equal(q.messages.at(-1),"add to cart");
    assert.deepEqual(cart.vehicleBinding,{vehicle:q.vehicle,catalog:q.catalog,...(sourcing?{seller:q.stock.retailer}:{})});
    assert.equal(cart.productReference,q.stock.part_id);
    assert.equal(cart.deliveryDays,q.stock.delivery_days);
    assert.equal(cart.inventoryCheckedAt,q.stock.checked_at);
    assert.deepEqual(cart.evidenceReferences,decision.evidence);
  }
  report.push([idx+1,q.kind,run.surface,q.status,decision.status,!run.failures.length,run.unsupported,run.failures.includes("criticalProtection"),trace,steps.reduce((sum,s)=>sum+s.ms,0).toFixed(2),run.failures.join("+")].join(","));
 }
}
const api=JSON.parse(readFileSync(base+"api.json"));
assert.equal(api.checksum,digest(api.records));
assert.deepEqual(api.receipts.map(r=>r.status),[401,403,404,201,200,201,201,201,429]);
writeFileSync(dir+"scores.csv",report.join("\n")+"\n");
console.log({drafts,traceable,explicitSeller,matched});
