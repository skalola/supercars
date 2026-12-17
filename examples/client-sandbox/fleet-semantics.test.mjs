import test from "node:test";
import assert from "node:assert/strict";
import {fleetFacts,fleetQuery} from "./fleet-semantics.mjs";

const vehicles=Object.freeze([
  {unit:"A",model:"2027 City Van",location:"Airport",service:"Check seals",mileage:19000,service_at_miles:20000},
  {unit:"B",model:"2024 City Van",location:"Pier",service:"Filter",mileage:50120,service_at_miles:50000},
  {unit:"C",model:"2026 Metro GL",location:"Pier",service:"Filter",mileage:38999,service_at_miles:40000}
].map(Object.freeze));
const records=[
  {unit:"A",date:"2023-05-20",mileage:16,service:"Valve check",imported:true},
  {unit:"A",date:"2024-05-20",mileage:100,service:"Seal inspection",imported:true,owner:"private"},
  {unit:"X",date:"2026-05-20",mileage:31000,service:"offscope",imported:true},
  {unit:"B",date:"2025-05-20",mileage:15012,service:"unpublished",imported:false}
];
const ask=query=>fleetQuery(vehicles,records,false,query);

test("only matching imported scope and authorized fields reach context",()=>{
  const facts=fleetFacts(vehicles,records,false);
  assert.doesNotMatch(facts,/private|offscope|unpublished/);
  assert.deepEqual(JSON.parse(facts).vehicles[0].history.map(r=>r.mileage),[100,16]);
  assert.deepEqual(ask({hasHistory:false}).rows.map(r=>r.unit),["B","C"]);
  assert.doesNotMatch(fleetFacts(vehicles,records,true),/Seal inspection|Valve check/);
  assert.equal(fleetQuery(vehicles,records,true,{hasHistory:true}).status,"HELD");
  assert.equal(JSON.parse(fleetFacts(vehicles,records,undefined)).status,"HELD");
  assert.equal(JSON.parse(fleetFacts(vehicles,undefined,false)).status,"HELD");
  assert.equal(ask({units:["B","X"]}).status,"HELD");
});

test("projection uses immutable inputs, recomputes grade before filtering, and aggregates correctly",()=>{
  const projected=ask({service:"filter",location:"pier",addMiles:1,tier:"orange",metric:"remaining"});
  assert.deepEqual(projected.rows.map(r=>r.unit),["C"]);
  assert.equal(projected.rows[0].recordedMileage,38999);
  assert.equal(projected.metrics.sum,1000);
  assert.equal(vehicles[2].mileage,38999);
  const rollup=ask({groupBy:"model",metric:"remaining"});
  assert.deepEqual(rollup.metrics.counts,{red:1,orange:1,green:1});
  assert.equal(rollup.metrics.mean,"627.00");
  assert.equal(rollup.groups[0].mean,"440.00");
  assert.equal(rollup.groups[0].range,1120);
  assert.equal(ask({model:"City"}).metrics.count,2);
  assert.equal(ask({metric:"overdue"}).metrics.sum,120);
  assert.equal(ask({location:"closed"}).metrics.count,0);
});

test("scope spoofing, invalid dates, conflicts and unsupported projections fail closed",()=>{
  for(const query of [{atMiles:19},{units:["A"],atMiles:99},{dealer:false},{units:[]},
    {units:["A"],atMiles:120,addMiles:0},{addMiles:-1},{addMiles:0.1},{addMiles:Number.MAX_SAFE_INTEGER},{metric:"tax"}])
    assert.equal(ask(query).status,"HELD");
  assert.equal(fleetQuery([vehicles[0],vehicles[0]],records,false,{}).status,"HELD");
  assert.equal(fleetQuery(vehicles,[{...records[0],date:"2025-02-30"}],false,{}).status,"HELD");
  assert.equal(fleetQuery([{...vehicles[0],mileage:NaN}],[],true,{}).status,"HELD");
});

test("computed states agree with independent distance and exact half-up averages",()=>{
  for(let i=0;i<251;i++){
    const mileage=(i*17)%2100+18999;
    const answer=ask({units:["A"],atMiles:mileage});
    const row=answer.rows[0];
    assert.equal(row.remaining,20000-mileage);
    assert.equal(row.tier,mileage>=20000?"red":mileage>=19000?"orange":"green");
  }
  const set=Array.from({length:8},(_,i)=>({...vehicles[0],unit:String(i),mileage:i?20000:20001}));
  assert.equal(fleetQuery(set,[],true,{metric:"remaining"}).metrics.mean,"-0.13");
});
