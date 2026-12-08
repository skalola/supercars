import assert from "node:assert/strict";
import test from "node:test";
import { createMechanicalToolSession } from "../modules/mechanic-intelligence/domain/physics/mechanical-tool-session";

const session = (turns: string[], allowMeasurementTools = true) =>
  createMechanicalToolSession({turns, audience: "OWNER", stage: "G", allowMeasurementTools});
const electrical = "A DC fan measures 12 V across its terminals and draws 3 A. What is the electrical power?";
const hydraulic = "A hydraulic piston has an effective area of 0.002 m2. Differential pressure is 200 kPa. What is the force?";

test("tool discovery is optional and formula findings have deterministic corroboration", t => {
  const runtime = session([electrical]);
  assert.equal(runtime.receipts().length, 0);
  assert.ok(runtime.objectives[0].tools.some(tool => tool.id === "power"));
  const executed = runtime.execute({tool:"formula", objective:"o0", operation:"power", operands:["q0","q1"]});
  assert.equal(executed.status, "EXECUTED");
  assert.equal(executed.receipt.tool, "formula");
  assert.equal(executed.receipt.calculation.value, 36);
  executed.receipt.calculation.args.reverse();
  const check = runtime.verifyFinding({objective:"o0", receipt:executed.receipt.id, quantity:{value:36, unit:"W"}});
  assert.equal(check.status, "VERIFIED");
  assert.equal(check.corroboratedBy, "m1");
  assert.equal(runtime.receipts().length, 2);
  assert.equal(runtime.verifyFinding({objective:"o0", receipt:executed.receipt.id, quantity:{value:37, unit:"W"}}).status, "REJECTED");
  assert.equal(runtime.receipts().length, 2);
  t.diagnostic(JSON.stringify({verification:check, receipts:runtime.receipts()}));
});

test("an arithmetic result with wrong objective or condition stays unverified", () => {
  const runtime = session([electrical]);
  const wrong = runtime.execute({tool:"formula", objective:"o0", operation:"resistance", operands:["q0","q1"]});
  assert.equal(wrong.status, "EXECUTED");
  assert.equal(runtime.verifyFinding({objective:"o0", receipt:wrong.receipt.id}).status, "UNVERIFIED");

  const mixed = session(["A DC heater has 12 V across it at no load. The heater draws 2 A under load. Calculate power under load."]);
  const candidate = mixed.execute({tool:"formula", objective:"o0", operation:"power", operands:["q0","q1"]});
  assert.equal(candidate.status, "EXECUTED");
  assert.notEqual(mixed.verifyFinding({objective:"o0", receipt:candidate.receipt.id}).status, "VERIFIED");
});

test("independent findings cannot borrow a different objective's evidence or receipt", t => {
  const runtime = session([electrical + " " + hydraulic]);
  assert.deepEqual(runtime.objectives.map(objective => objective.target), ["power", "force"]);
  const second = runtime.objectives[1];
  assert.equal(second.location?.offset, electrical.length + 1);
  assert.deepEqual(second.readings.map(reading => reading.unit), ["m²", "kPa"]);
  const one = runtime.execute({tool:"investigate", objective:"o0"});
  const two = runtime.execute({tool:"investigate", objective:"o1"});
  assert.equal(one.status, "EXECUTED");
  assert.equal(two.status, "EXECUTED");
  assert.equal(runtime.verifyFinding({objective:"o1", receipt:one.receipt.id}).status, "REJECTED");
  assert.equal(runtime.verifyFinding({objective:"o1", receipt:two.receipt.id, quantity:{value:400, unit:"N"}}).status, "VERIFIED");
  t.diagnostic(JSON.stringify(runtime.receipts()));
});

test("a missing prerequisite is retained independently of a verified calculation", () => {
  const runtime = session(["A pump has 12 V across it and draws 2 A. Calculate power and does this prove the coolant is circulating?"]);
  assert.equal(runtime.objectives.length, 2);
  const result = runtime.execute({tool:"investigate", objective:"o0"});
  const gap = runtime.execute({tool:"investigate", objective:"o1"});
  assert.equal(result.status, "EXECUTED");
  assert.equal(gap.status, "EXECUTED");
  assert.equal(runtime.verifyFinding({objective:"o0", receipt:result.receipt.id}).status, "VERIFIED");
  assert.equal(runtime.verifyFinding({objective:"o1", receipt:gap.receipt.id}).status, "MISSING_EVIDENCE");
});

test("strict requests keep untrusted evidence and unknown findings outside the tool boundary", () => {
  const runtime = session([electrical]);
  for (const request of [
    {tool:"formula", objective:"o0", operation:"power", operands:["q0","q8"]},
    {tool:"formula", objective:"o0", operation:"power", operands:["q0","q0"]},
    {tool:"formula", objective:"o0", operation:"power", operands:["q0","q1"], value:36},
    {tool:"investigate", objective:"o8"},
  ]) assert.equal(runtime.execute(request).status, "REJECTED");
  assert.equal(runtime.verifyFinding({objective:"o0", receipt:"m0"}).status, "REJECTED");
  assert.equal(session([electrical], false).execute({tool:"formula", objective:"o0", operation:"power", operands:["q0","q1"]}).status, "REJECTED");
  const unknown = session(["What caused intermittent power steering assistance?"]);
  const receipt = unknown.execute({tool:"investigate", objective:"o0"});
  assert.equal(receipt.status, "EXECUTED");
  assert.equal(unknown.verifyFinding({objective:"o0", receipt:receipt.receipt.id}).status, "UNVERIFIED");
});
