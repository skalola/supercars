// Local symbolic strategy qualification with synthetic source observations only.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { resolveEngineeringRequest } from "../../../modules/mechanic-intelligence/domain/physics/engineering-request";
import { publishedStrategies, type EngineeringStrategy } from "../../../modules/mechanic-intelligence/domain/physics/strategy-memory";

const fixtures = [
  ["An ohmic DC heater carries 2 A; its electrical resistance is 3 ohm. Calculate its power.",12],
  ["A DC resistor draws 0.5 A; its resistance is 8 ohm. Calculate electrical power.",2],
  ["A resistive DC defogger draws 4 A and its resistance is 5 ohm. What is its electrical power?",80],
  ["An ohmic DC injector coil draws 0.25 A and its resistance is 16 ohm. Calculate its power.",1],
] as const;
function observe(inquiry:string, expected:number, registry:EngineeringStrategy[], role:"OWNER"|"SHOP") {
  const started=performance.now();
  const result=resolveEngineeringRequest([inquiry],role,"G",registry);
  assert.ok(result && "computation" in result.request && result.request.computation);
  const calc=result.calculations[0];
  assert.ok(calc && "value" in calc && calc.value===expected && "unit" in calc && calc.unit==="W");
  const strategy={...result.request.strategyShape,steps:result.request.computation.map(s=>({relation:s.relation,target:s.target}))};
  const inputs=result.request.computation.flatMap(s=>s.inputs.flatMap(i=>i.sourceIds));
  assert.equal(new Set(inputs).size,2);
  return {strategy,reused:result.request.reusedStrategy,inputs,ms:performance.now()-started,
    inquiryHash:createHash("sha256").update(inquiry).digest("hex"),value:calc.value};
}
const [first, independent, ...holdouts]=fixtures;
const proposal=observe(first[0],first[1],[],"SHOP");
const verifier=observe(independent[0],independent[1],[],"OWNER");
assert.deepEqual(proposal.strategy,verifier.strategy);
const registry=[proposal.strategy];
const receipts=[];
for (const [question,value] of holdouts) {
  for (const role of ["OWNER","SHOP"] as const) {
    const replay=observe(question,value,registry,role);
    assert.equal(replay.reused,true);
    const revoked=observe(question,value,[],role);
    assert.equal(revoked.reused,false);
    receipts.push({role,replay,revoked});
  }
}
console.log(JSON.stringify({scope:"SYNTHETIC_LAB_REGISTRY",proposal,verifier,receipts}));

if (process.argv.includes("--verify-registry")) {
  for (const [question,value] of holdouts) {
    for (const role of ["OWNER","SHOP"] as const) assert.ok(observe(question,value,publishedStrategies,role).reused);
  }
}
