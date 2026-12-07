import test from "node:test";
import assert from "node:assert/strict";
import { compareBranchAlternatives } from "../modules/mechanic-intelligence/domain/physics/network-hypotheses";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

test("divider predictions agree with two independent closed-form models for 96 value and supply combinations", () => {
  for (let i=1;i<=96;i++) {
    const a=i+1,b=103-i,v=5+i/10;
    const branches=[{id:"R1",from:"P",to:"X",ohms:a,source:"a"},{id:"R2",from:"X",to:"G",ohms:b,source:"b"}];
    const alternatives=[{branch:"R1",factor:2},{branch:"R2",factor:2}];
    const r=compareBranchAlternatives({branches,positive:"P",reference:"G",volts:v},alternatives);
    assert.equal(r?.candidates[0].node,"X");
    assert.ok(Math.abs(r.candidates[0].volts[0]-v*b/(2*a+b))<1e-10);
    assert.ok(Math.abs(r.candidates[0].volts[1]-v*2*b/(a+2*b))<1e-10);
    assert.deepEqual(compareBranchAlternatives({branches,positive:"P",reference:"G",volts:0},alternatives)?.candidates,[]);
  }
});
test("the existing planner presents conditional model predictions to owner and shop", () => {
  const inquiry="R1 is a 3 ohm resistor between P and X. R2 is a 6 ohm resistor between X and G. The DC supply is 12 V between P and G. Which node voltage would distinguish doubled R1 from doubled R2?";
  for(const audience of ["OWNER","SHOP"] as const) {
    const r=resolveEngineeringRequest([inquiry],audience);
    assert.match(r?.title ?? "", /node X relative to G/);
    assert.match(r!.detail,/6 V/);assert.match(r!.detail,/9.6 V/);
  }
});
