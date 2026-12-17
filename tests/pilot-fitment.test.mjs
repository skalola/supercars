import test from "node:test";
import assert from "node:assert/strict";
import {example} from "../scripts/pilot-fitment-oracle.mjs";
test("all inquiries and synthetic installations are distinct; no customer data",()=>{
 const panel=Array.from({length:100},(_,n)=>example(n+1));
 assert.equal(new Set(panel.map(q=>q.messages.join("|"))).size,100);
 assert.equal(new Set(panel.map(q=>q.vehicle.evidenceId)).size,100);
 assert.equal(panel.filter(q=>q.protection).length,10);
 assert.equal(panel.filter(q=>q.status==="INTERNAL_DRAFT").length,30);
 for(const q of panel)assert.match(q.requested,/^[A-HJ-NPR-Z0-9]{17}$/);
});
