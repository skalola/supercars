const test = require("node:test");
const assert = require("node:assert/strict");
const {checkClaims,proseKind} = require("./prose-first.cjs");

test("educational text stops before a governed assertion",()=>{
  const result=checkClaims("Fluid transfers heat. Tighten to 95 Nm. The next sentence depends on it.","THEORY",["What does coolant do?"],"UNDETERMINED");
  assert.equal(result.guidance.detail,"Fluid transfers heat.");
  assert.ok(result.partial);
  for (const answer of ["Replace the pump.", "The vehicle is safe.", "You can drive home.", "Confirmed failure."]) {
    assert.equal(checkClaims(answer,"HYPOTHESIS",["My engine is overheating."],"UNDETERMINED"),undefined);
  }
});
test("no role expansion and no vehicle decisions from an explanation",()=>{
  for(const q of ["What is the torque specification?","Explain how to bypass a fuse","Why does the engine stall on VIN TESTV1N0000000001?","Which wheel fits my car?","Explain a tenant invoice."])
    assert.equal(proseKind([q],"shop"),null);
  assert.equal(proseKind(["My engine stalls. Why?"],"retailer"),null);
  assert.equal(proseKind(["How does coolant transfer heat?"],"retailer"),"THEORY");
});

test("a tool nomination can only return a verified result from the original observations",async t=>{
  const {proseFirst}=require("./prose-first.cjs");
  let content="REQUEST ENGINEERING";
  t.mock.method(globalThis,"fetch",async()=>Response.json({usage:{total_tokens:123},choices:[{message:{content},finish_reason:"stop"}]}));
  const trial={input:{observations:["We have a 3 A draw at 18 V. Calculate electrical power."],cognitive:"SHOP"},guidance:{urgency:"UNDETERMINED"}};
  const result=await proseFirst(trial,"THEORY","local-test","not-a-key");
  assert.equal(result.trace.reason,"VERIFIED_ENGINEERING");
  assert.match(result.guidance.title,/54 W/);
  content="REQUEST EVIDENCE";
  let requested;
  trial.input.retrieveEvidence=async question=>{requested=question;return [];};
  const held=await proseFirst(trial,"THEORY","local-test","not-a-key");
  assert.equal(requested,trial.input.observations[0]);
  assert.equal(held.guidance,undefined);
  content="REQUEST BOOKING";
  assert.equal((await proseFirst(trial,"THEORY","local-test","not-a-key")).guidance,undefined);
});

test("causal driving force is distinct from driving instructions",()=>{
  const turns=["What changes heat transfer?"];
  const verify=text=>checkClaims(text,"THEORY",turns,"UNDETERMINED");
  assert.ok(verify("A temperature gradient is the driving force for heat transfer."));
  assert.equal(verify("Continue driving until the temperature changes."),undefined);
  assert.equal(verify("You should drive now."),undefined);
});

test("an investigation asking for observations cannot end with a bare hypothesis",()=>{
  const turns=["My engine stalls under load. What evidence could help?"];
  const review=answer=>checkClaims(answer,"HYPOTHESIS",turns,"UNDETERMINED");
  assert.equal(review("It could be fuel delivery or ignition."),undefined);
  assert.equal(review("It could be an injector. Replace it."),undefined);
  assert.ok(review("It could be inadequate fuel delivery or an ignition problem. A falling fuel pressure during the event would favor the former."));
});
test("reject an unexpected served model and preserve provider cooldown",async t=>{
  const {proseFirst}=require("./prose-first.cjs");
  const trial={input:{observations:["Why does a bearing get warm?"],cognitive:"SHOP"},guidance:{urgency:"UNDETERMINED"}};
  let response=Response.json({model:"other",choices:[{message:{content:"Friction dissipates energy."},finish_reason:"stop"}]});
  t.mock.method(globalThis,"fetch",async()=>response);
  const run=()=>proseFirst(trial,"THEORY","expected","unused");
  assert.equal((await run()).trace.reason,"MODEL_MISMATCH");
  response=new Response(null,{status:429,headers:{"retry-after":"880"}});
  assert.equal((await run()).trace.retryAfterSeconds,880);
});

test("bound explanation length by objective, not by component",()=>{
  const review=(answer,question)=>checkClaims(answer,"THEORY",[question],"UNDETERMINED");
  const answer="Internal damping dissipates energy as heat. Temperature rises continuously.";
  assert.equal(review(answer,"Why does a shock absorber become warm?").guidance.detail,"Internal damping dissipates energy as heat.");
  const full="A spring stores energy during compression. A damper dissipates it during motion.";
  assert.equal(review(full,"How do a spring and a damper differ?").guidance.detail,full);
  assert.equal(review("A cart loses kinetic energy while its speed stays the same.","Why does a cart slow?"),undefined);
});

test("a repeated operating pattern cannot localize the cause",()=>{
  const q=["My engine stalls at idle. What observations could help?"];
  assert.equal(checkClaims("It might be fuel or ignition. If it improves away from idle that favors ignition.","HYPOTHESIS",q,"UNDETERMINED"),undefined);
  assert.ok(checkClaims("It might be fuel or ignition. Falling rail pressure during a stall would support poor delivery.","HYPOTHESIS",q,"UNDETERMINED"));
});
