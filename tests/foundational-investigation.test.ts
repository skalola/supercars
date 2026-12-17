import test from "node:test";
import assert from "node:assert/strict";
import { prepareCognitiveSelection, reviewCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

const base = { method: "none", contradiction: "none", passage: "none", facts: [] };
for (const role of ["SHOP", "OWNER"] as const) {
  test(role + " verifies separately nominated operations against source readings", () => {
    const turns = ["Input fell from 15 V to 8 V. Output fell from 10 V to 6 V. What are both differences?"];
    const result = reviewCognitiveSelection(turns, {...base, calculation:"difference q0 q1", additionalCalculations:["difference q2 q3"]}, [], role);
    assert.deepEqual(result.result?.calculations.map(c => c.value), [7,4]);
    assert.equal(reviewCognitiveSelection(turns, {...base, calculation:"difference q0 q1", additionalCalculations:["invented q2 q3"]}, [], role).status, "INVALID_ENGINEERING");
  });
  test(role + " solves independent objectives with three existing operations", () => {
    const turns = ["A heater has 12 V across its terminals and draws 3 A at the same instant. What electrical power does it consume? An ideal fixed 4:1 reduction receives 2800 rpm. What output speed is expected? A reservoir collected 200 mL in 10 seconds. What is the flow rate?"];
    const answer = resolveEngineeringRequest(turns, role);
    assert.equal(answer?.objectives?.length, 3);
    assert.equal(answer.status, "VALIDATED");
    for (const value of ["36 W","700 rpm","0.00002"]) assert.ok(answer.title.includes(value));
  });
}
test("an early cylinder pressure observation survives intervening workshop facts", () => {
  const records = Array.from({length: 10}, (_, i) => `Cylinder ${i+1} dry compression was ${150+i} psi.`);
  const data = JSON.parse(prepareCognitiveSelection([...records, "What was cylinder 1 dry compression?"], [], "SHOP").user);
  assert.ok(data.workshop.some((fact: {spans:string[]}) => fact.spans.includes("s0")));
  assert.ok(data.workshop.length > 6);
});

test("a quantity finding preserves an independently established service decision and its evidence", async () => {
  const { combineEngineeringCheck } = await import("../modules/mechanic-intelligence/domain/cognitive-guidance");
  const quantity = { urgency:"UNDETERMINED" as const, title:"Measured difference", detail:"Measured under load.", sources:[] };
  const diagnostic = { ...quantity, title:"Check the response", detail:"Compare command and feedback.", equivalentAnswers:["Measure feedback"], sources:[{label:"Workshop reference",href:"https://example.test/check"}] };
  const answer = combineEngineeringCheck(quantity, diagnostic);
  assert.equal(answer.title, quantity.title);
  assert.ok(answer.detail.includes(quantity.detail) && answer.detail.includes(diagnostic.detail));
  assert.deepEqual(answer.equivalentAnswers, diagnostic.equivalentAnswers);
  assert.deepEqual(answer.sources, diagnostic.sources);
  assert.equal(combineEngineeringCheck(quantity,{...quantity,title:"Generic follow-up"}),quantity);
});

test("a valid electrical calculation does not verify a separate mechanical claim", () => {
  for (const role of ["SHOP","OWNER"] as const) {
    const result = resolveEngineeringRequest(["A DC fan has 12 volts across it and draws 3 amps. What power is going into the fan, and does that prove the impeller moves air?"],role);
    assert.equal(result?.status,"MISSING_EVIDENCE");
    assert.ok(result.title.includes("36 W"));
    assert.equal(result.objectives?.[1].status,"NOT_ESTABLISHED_BY_CALCULATION");
    assert.ok(result.detail.includes("impeller moves air"));
  }
});

test("corrected readings remain traceable without being offered as active operands", () => {
  const turns = ["The fan measured 3 A.","Correction: the fan actually measured 4 A.","What current was measured?"];
  const input = JSON.parse(prepareCognitiveSelection(turns, [], "SHOP").user);
  assert.ok(input.inactiveReadings.some((row: {quote:string; status:string}) => row.quote === "3 A" && row.status === "SUPERSEDED"));
  assert.ok(input.readings.every((row: string[]) => row[2] !== "3 A"));
  assert.ok(input.conversation.includes(turns[0]));
});

test("outcome retrieval nominates distinct component functions and respects excluded applications", async () => {
  const {outcomeSubject} = await import("../modules/mechanic-intelligence/domain/operating-principle-index");
  assert.equal(outcomeSubject("the compressor pumps","compressor clutch input")?.object,"function:refrigerant-vapor-pressure-rise");
  assert.equal(outcomeSubject("the thermostat regulates flow","coolant thermostat")?.object,"function:coolant-flow-regulation");
  assert.equal(outcomeSubject("the compressor works","shop air compressor"),undefined);
  assert.equal(outcomeSubject("the compressor and evaporator work","air conditioning"),undefined);
});

test("investigation preserves a verified experiment when another independently scoped objective has no eligible operation", async () => {
  const {investigateEngineeringObjectives} = await import("../modules/mechanic-intelligence/domain/investigate-engineering-objectives");
  const turns = ["A bench heater has 8 V across it and draws 2 A. What electrical power does it consume? A separate mechanism has an unidentified linkage. What material is its pivot made from?"];
  for (const audience of ["SHOP","OWNER"] as const) {
    const result = investigateEngineeringObjectives({turns,audience,stage:"G",allowMeasurementTools:true});
    assert.ok(result);
    assert.ok(result.title.includes("16 W"));
    assert.equal(result.status,"MISSING_EVIDENCE");
    assert.deepEqual(result.objectives?.map(o=>o.status),["CALCULATED","NOT_ESTABLISHED_BY_CALCULATION"]);
  }
});

test("symbolic strategy acquisition requires independent numerical and unit agreement across exercises",async () => {
  const {acquireVerifiedStrategy} = await import("../modules/mechanic-intelligence/domain/physics/acquire-verified-strategy");
  const {authorizedRelationships} = await import("../modules/mechanic-intelligence/domain/physics/relationships");
  const fixture=(pressure:number,expected:number)=>({inquiry:"An ideal hydraulic piston pushes perpendicular to a lever with a 0.25 m moment arm. Differential pressure is "+pressure+" kPa. Effective piston area is 0.004 m2. Calculate torque.",expected,unit:"N·m"});
  const first=fixture(320,320),second=fixture(125,125);
  const run=(exercises:typeof first[])=>acquireVerifiedStrategy(authorizedRelationships(),exercises);
  assert.deepEqual(run([first,second])?.steps.map(s=>s.target),["force","torque"]);
  assert.equal(run([first,first]),undefined);
  assert.equal(run([first,{...second,expected:126}]),undefined);
  assert.equal(run([first,{...second,unit:"J"}]),undefined);
});

test("reported observations bind to every requested qualifier across long context",async()=>{
  const {recallEngineeringObservation:recall}=await import("../modules/mechanic-intelligence/domain/recall-engineering-observation");
  const lines=Array.from({length:10},(_,i)=>"Cylinder "+(i+1)+" dry compression was "+(150+i)+" psi.").join(" ");
  assert.equal(recall([lines,"What dry compression did I report for cylinder 1?"])?.title,"Reported measurement: 150 psi");
  assert.equal(recall([lines,"What wet compression did I report for cylinder 1?"]),undefined);
  assert.equal(recall([lines,"What cylinder compression did I report?"]),undefined);
  assert.equal(recall(["The fan measured 3 A.","Correction: the fan actually measured 4 A. What current was measured?"])?.title,"Reported measurement: 4 A");
});

test("model-nominated arithmetic reaches objective verification before approval", () => {
  const turns = ["R1 measured 15 V and then 8 V. R2 measured 10 V and then 6 V. What are the voltage drops across R1 and R2?"];
  for (const audience of ["OWNER", "SHOP"] as const) {
    const review = reviewCognitiveSelection(turns, { ...base, calculation: "difference q0 q1" }, [], audience);
    assert.equal(review.status, "MISSING_EVIDENCE");
    assert.equal(review.reason, "REQUESTED_RESULT_WITHHELD");
    assert.equal(review.result, null);
    assert.ok("verificationGap" in review && review.verificationGap);
    assert.match(review.verificationGap.detail, /R1 and across R2/);
  }
});

test("voltage and current support one operating result only when bound to the same component", () => {
  for (const audience of ["OWNER", "SHOP"] as const) {
    const mismatch = reviewCognitiveSelection(
      ["The voltage across the left lamp is 12 V. The right lamp draws 4 A. Calculate electrical power."],
      { ...base, calculation: "power q0 q1" }, [], audience,
    );
    assert.equal(mismatch.status, "MISSING_EVIDENCE");
    assert.ok("verificationGap" in mismatch && mismatch.verificationGap);
    assert.match(mismatch.verificationGap.detail, /same component/);
    const sameLoad = reviewCognitiveSelection(
      ["The heater has 12 V across the heater and 4 A through the heater. Calculate the resistance."],
      { ...base, calculation: "resistance q0 q1" }, [], audience,
    );
    assert.equal(sameLoad.status, "VALIDATED");
    assert.equal(sameLoad.result?.calculations[0].value, 3);
  }
});
