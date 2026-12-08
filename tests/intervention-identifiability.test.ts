import assert from "node:assert/strict";
import test from "node:test";
import {assessBundledIntervention,compareInterventionTrials} from "../modules/mechanic-intelligence/domain/intervention-identifiability";

test("counterfactual predictions agree with all observed experimental rows",()=>{
  const factors=["alpha","beta","gamma"];
  // Independent oracle: intervention columns are 0b001, 0b010, 0b100.
  for(let mask=0;mask<8;mask++){
    const rows=factors.map((factor,i)=>({changed:[factor],symptomCleared:!!(mask & (1<<i))}));
    const expected=[1,2,4].indexOf(mask);
    assert.deepEqual(compareInterventionTrials(factors,rows)?.compatible,expected<0?[]:[factors[expected]]);
  }
  assert.equal(compareInterventionTrials(["a","a"],[{changed:["a"],symptomCleared:true}]),undefined);
});

test("a causal conclusion requires a matched target and independent variation",()=>{
  const report="We adjusted the spring and the guide together. The oscillation disappeared. Was the spring confirmed responsible?";
  assert.equal(assessBundledIntervention([report])?.request.proof.compatible.length,2);
  for(const change of [report.replace("the spring confirmed","the shaft confirmed"),report.replace("adjusted","never adjusted"),report.replace("We adjusted","Nobody adjusted"),report.replace("adjusted","almost adjusted"),report.replace("together","separately")])
    assert.equal(assessBundledIntervention([change]),undefined);
});

test("controlled records combine all matched trials and reject unregistered interventions", async()=>{
  const {assessControlledInterventions} = await import("../modules/mechanic-intelligence/domain/intervention-identifiability");
  const prompt = "Matched trials, assuming one cause:\nFactors: pad, guide\nChanged: pad, guide; symptom cleared\nChanged: pad; symptom remained\nWhich changes fit the observations?";
  assert.deepEqual(assessControlledInterventions([prompt])?.request.proof.compatible,["guide"]);
  assert.equal(assessControlledInterventions([prompt.replace("Changed: pad;", "Changed: rotor;")]),undefined);
  assert.equal(assessControlledInterventions([prompt.replace("Matched trials","Unmatched trials")]),undefined);
});
