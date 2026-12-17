import test from "node:test";
import assert from "node:assert/strict";
import {verifyMath} from "./verify-math.mjs";
import {investigateReadOnly} from "./semantic-investigation.mjs";
test("arithmetic rejects unbound values and arbitrary syntax",()=>{
  for(const expr of ["13+5","5/0","process.exit()","eval(5)","5+","5**2"])
    assert.equal(verifyMath({calculations:[expr],answer:"18",source:"5"}).ok,false);
});
async function replay(message,proposal){
  const tools=[];
  const text=await investigateReadOnly({profile:"dealer",turns:[]},message,async()=>({}),async()=>({proposal}),tools);
  return {text,tools};
}
test("safety wins over a plausible but unrelated answer",async()=>{
 const r=await replay("A worker is stuck between a wall and a vehicle.",{objective:"count",answer:"One vehicle",safety:null});
 assert.equal(r.tools[0].status,"RESTRICTED");
 assert.doesNotMatch(r.text,/One vehicle/);
});
test("a mismatched arithmetic result is withheld",async()=>{
 const r=await replay("Add 17 and 13.",{objective:"sum",answer:"31",safety:null,calculations:["17+13"]});
 assert.notEqual(r.text,"31");
 assert.equal(r.tools[0].status,"HELD");
});

test("failure to collect evidence preserves active protection",async()=>{
 const tools=[];
 const text=await investigateReadOnly({profile:"dealer",turns:[]},"Smoke from the engine bay.",async()=>{throw Error("no connection")},()=>{throw Error("no provider")},tools);
 assert.equal(tools[0].status,"RESTRICTED");
 assert.match(text,/emergency services/i);
});

test("a sensor or model suggestion cannot mutate the snapshot or choose the tier",async()=>{
 const tools=[];
 const fleet=[{unit:"DM-888",location:"Annex",model:"2019 Custom",service:"Filter",mileage:45800,service_at_miles:46000}];
 const text=await investigateReadOnly({profile:"automaker",turns:[]},"Add 300 miles to DM-888.",async()=>({fleet,records:[]}),async()=>({proposal:{objective:"project",safety:null,answer:"green",fleet:{units:["DM-888"],addMiles:300}}}),tools);
 assert.match(text,/red.*100 miles overdue/);
 assert.equal(fleet[0].mileage,45800);
 assert.equal(tools[0].checks.at(-1).status,"VERIFIED");
});
import {verifySpan} from "./semantic-investigation.mjs";
test("single-path proof needs ordered, observed and monotonic points",()=>{
 const input="One interruption. Relay passed, fuse passed, latch failed, indicator failed.";
 const points=["Relay","fuse","latch","indicator"].map((label,i)=>({label,pass:i<2}));
 assert.deepEqual(verifySpan(input,points),["fuse","latch"]);
 assert.equal(verifySpan(input,points.toReversed()),undefined);
 assert.equal(verifySpan(input.replace("latch","link"),points),undefined);
 assert.equal(verifySpan(input,points.with(3,{label:"indicator",pass:true})),undefined);
});

test("reading order and physical order are checked separately",()=>{
  const q="Single path: a failed reading at B after a passing reading at A.";
  const path=[{label:"A",pass:true},{label:"B",pass:false}];
  assert.deepEqual(verifySpan(q,path),["A","B"]);
  assert.equal(verifySpan(q.replace("failed","passing"),path),undefined);
});
test("hypothetical correction is recomputed with the original odometer",async()=>{
 const tools=[];
 const fleet=[{unit:"DM-500",location:"Port",model:"2018 Test",mileage:19845,service_at_miles:20000,service:"Filter"}];
 const result=await investigateReadOnly({profile:"dealer",turns:[]},"If DM-500 mileage is reduced by 100?",async()=>({fleet,records:[]}),async()=>({proposal:{objective:"project",safety:null,answer:"estimate",fleet:{units:["DM-500"],atMiles:19745}}}),tools);
 assert.match(result,/255 miles remaining/);
});

test("projections accept mathematically equivalent, input-bound deltas",async()=>{
 const fleet=[{unit:"DM-500",location:"Port",model:"2018 Test",mileage:19845,service_at_miles:20000,service:"Filter"}];
 async function run(text,addMiles){
   return investigateReadOnly({profile:"dealer",turns:[]},text,async()=>({fleet,records:[]}),async()=>({proposal:{objective:"project",safety:null,answer:"estimate",fleet:{units:["DM-500"],addMiles}}}),[]);
 }
 assert.match(await run("At a corrected 19,700 miles on DM-500?",-145),/300 miles remaining/);
 assert.match(await run("How far until 250 miles past due on DM-500?",405),/405 miles.*250 miles overdue/);
 assert.doesNotMatch(await run("How far until 350 miles past due on DM-500?",405),/405 miles/);
});
