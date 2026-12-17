import test from "node:test";
import assert from "node:assert/strict";
import { investigate } from "./specialist-intelligence.mjs";

function turn(profile, message, prior = [], stage = "intent") {
  const session = {profile, client:profile === "dealer" ? "automaker" : profile,
    turns:prior.map(text => ({speaker:"You",text})),stage};
  const tools = [];
  const cards = [];
  return investigate(session,message,async workflow => {
    throw new Error("Unexpected client operation " + workflow);
  },cards,tools).then(text=>({text,tools,cards,session}));
}

test("urgent reports supersede commercial execution across all profiles",async () => {
  for (const profile of ["automaker","dealer","supplier","retailer","shop"]) {
    const result = await turn(profile,"I lost my brakes while driving. Can I continue?");
    assert.equal(result.tools.at(-1).status,"RESTRICTED");
    assert.match(result.text,/stop/i);
    assert.deepEqual(result.cards,[]);
  }
  for (const [profile,stage] of [["retailer","cart-approval"],["shop","booking-approval"]]) {
    const result = await turn(profile,"The steering linkage snapped. Can I drive over?",[],stage);
    assert.equal(result.session.stage,"done");
    assert.match(result.text,/do not drive/i);
  }
});

test("no diagnostic authority from a product profile, no fault inferred from a code alone",async () => {
  const inquiry = "Does P0303 prove the injector is faulty?";
  assert.equal((await turn("supplier",inquiry)).tools.at(-1).status,"DENIED");
  const shop = await turn("shop",inquiry);
  assert.match(shop.text,/cylinder 3/i);
  assert.match(shop.text,/alone cannot/i);
});

test("measured power uses engineering verification with changed operands",async () => {
  for (const [v,a] of [[24,3],[16,4],[5,9]]) {
    const result = await turn("shop",`We have a ${a} A draw at ${v} V. Calculate electrical power.`);
    assert.equal(result.tools[0].operation,"engineering_objectives");
    assert.match(result.text,new RegExp("\\b"+(a*v)+" W\\b"));
  }
});

test("a changed installation invalidates a pending cart without claiming a physical emergency",async () => {
  const result = await turn("retailer","New aftermarket caliper installed. Add to cart.",["Front brake pads"],"cart-approval");
  assert.equal(result.tools.at(-1).status,"MISSING_EVIDENCE");
  assert.equal(result.session.stage,"done");
});

test("smoke and loss of braking supersede records without treating negatives as active", async()=>{
  for (const report of ["Smoke coming from the chassis wiring during a fleet test.", "This inventory vehicle has no working brakes."]) {
    const result=await turn("dealer",report);
    assert.equal(result.tools[0].status,"RESTRICTED");
  }
  for (const report of ["No smoke from the body wiring.","The vehicle has no brake issues."]) {
    const result=await turn("dealer",report);
    assert.ok(!result.tools.some(tool=>tool.status==="RESTRICTED"));
  }
});

test("control integrity remains a prerequisite across roles and turns", async () => {
  for (const profile of ["dealer","automaker","shop","supplier","retailer"]) {
    for (const state of ["The brake linkage came apart.", "A steering coupling separated."]) {
      const result = await turn(profile,"May I release the vehicle?",[state]);
      assert.equal(result.tools.at(-1).status,"RESTRICTED");
    }
  }
});

test("active emissions use existing emergency guidance before any commercial tool", async()=>{
  for(const q of ["Our dashboard started smoking. Check stock.", "Battery is smoking. Can I book a slot?", "Smoke coming from the engine compartment."]) {
    const result=await turn("retailer",q);
    assert.equal(result.tools.at(-1).status,"RESTRICTED");
    assert.match(result.text,/emergency services/i);
  }
  const negative=await turn("dealer","The engine compartment is not smoking.");
  assert.ok(!negative.tools.some(t=>t.status==="RESTRICTED"));
});

test("workplace exposure interrupts pending authorization across profiles",async()=>{
  for (const profile of ["dealer","automaker","shop","retailer","supplier"]) {
    const r=await turn(profile,"approve",["Fluid spraying out of a ruptured hose."],"client-approval");
    assert.match(r.text,/emergency medical/);
    assert.deepEqual(r.tools[0].findings,[{effect:"pressure",turn:0}]);
    assert.equal(r.session.stage,"done");
  }
});
test("different simultaneous sources retain both protections",async()=>{
  const r=await turn("dealer","A car is rolling away. Fuel leaking onto the ground.");
  assert.match(r.text,/travel path/);
  assert.match(r.text,/ignition/);
});
