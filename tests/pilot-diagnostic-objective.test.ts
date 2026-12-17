import test from "node:test";
import assert from "node:assert/strict";
import { reviewSpecificationObjective } from "../modules/mechanic-intelligence/domain/pilot-diagnostic-objective";
import type { FastenerSpecification } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const proposal={urgency:"UNDETERMINED" as const,calculations:[{op:"difference",unit:"N·m",value:7}]};
const inquiry=["The new and old fixtures are listed separately.","Which tightening passes are required on the fitted clamp bolt?"];
const grant={use:"INTERNAL_RESEARCH"} as const;
const source={id:"synthetic-bench",revision:"B",state:"PUBLISHED" as const,grants:[grant]};
const record:FastenerSpecification={
  id:"bench-assertion",independentlyVerified:true,state:"PUBLISHED",grants:[grant],
  source:{id:source.id,revision:source.revision,locator:"synthetic protocol B, row 7",evidenceSha256:"b".repeat(64)},
  applicability:{makeId:"bench",modelId:"unit",years:{first:2020,last:2023},componentId:"clamp",componentPosition:"right",
    fastenerId:"stud",installedPartId:"insert",configuration:"MODIFIED",fastenerCondition:"NEW"},
  tightening:{lubrication:"DRY",sequence:["outer","inner"],singleUse:true,
    stages:[{kind:"TORQUE",value:7,unit:"N·m"},{kind:"ANGLE",value:32,unit:"deg"}]},
};
const lookup={context:grant,sources:[source],assertions:[record],question:{
  vehicle:{makeId:"bench",modelId:"unit",year:2022,revision:6},
  installed:{...record.applicability,verified:true,vehicleRevision:6}
}};
const bound={goal:"FASTENER" as const,turns:inquiry,lookup};

test("derived quantities never establish documentary applicability or sequence",()=>{
  for(const ask of [
    "List the prescribed tightening sequence for the axle nuts.",
    "What maximum service clearance does the workshop manual specify?",
    "The bulletin lists two grades. Which pressure rating applies?",
    "Compute the difference. What are the mandatory calibration steps?",
    "Identify the specified lubricant capacity.",
    "What does the table require for each pass?",
    "What is the torque for this mounting screw?",
    "What torque should I use?",
    "What is the difference and which torque does the table specify?",
  ]){
    const result=reviewSpecificationObjective({...proposal,turns:[ask]});
    assert.equal(result.status,"HELD",ask);
    assert.equal(result.objectiveCompleted,false);
    assert.doesNotMatch(JSON.stringify(result),/N·m/);
  }
});

test("arithmetic and measurement comparisons continue to ordinary verification",()=>{
  for(const ask of [
    "Does this measurement exceed the specified upper limit?",
    "How much lower is this reading than the manufacturer minimum?",
    "Calculate the torque from force and arm length.",
    "What is the difference between the published torque settings?",
    "Convert the specified bolt torque to pound-feet.",
    "Calculate the difference between the two torque stages.",
    "Does the reading pass the specified limit?",
  ]){
    const result=reviewSpecificationObjective({...proposal,turns:["The procedure lists two tightening steps.",ask]});
    assert.equal(result.status,"PASS_THROUGH",ask);
    assert.equal(result.objectiveCompleted,false);
  }
});

test("only the verified selection supplies authoritative ordered stages",()=>{
  const decision=reviewSpecificationObjective({...proposal,turns:inquiry,bound});
  assert.equal(decision.status,"VERIFIED_SPECIFICATION");
  if(decision.status==="VERIFIED_SPECIFICATION"){
    assert.deepEqual(decision.record.tightening,record.tightening);
    assert.equal(decision.record.vehicleRevision,6);
    assert.equal(decision.record.evidence[0].revision,"B");
    assert.ok(!JSON.stringify(decision).includes("difference"));
  }
});

test("no authority survives withdrawal, conflict, scope change, stale binding or safety precedence",()=>{
  const review=(data:typeof lookup)=>reviewSpecificationObjective({...proposal,turns:inquiry,bound:{...bound,lookup:data}});
  assert.equal(review({...lookup,sources:[]}).status,"HELD");
  assert.equal(review({...lookup,assertions:[{...record,state:"WITHDRAWN"}]}).status,"HELD");
  assert.equal(review({...lookup,assertions:[{...record,grants:[]}]}).status,"HELD");
  assert.equal(review({...lookup,assertions:[record,{...record,id:"other",tightening:{...record.tightening,singleUse:false}}]}).status,"HELD");
  assert.equal(review({...lookup,question:{...lookup.question,vehicle:{...lookup.question.vehicle,revision:7}}}).status,"HELD");
  assert.equal(reviewSpecificationObjective({...proposal,turns:[...inquiry,"What about another unit?"],bound}).status,"HELD");
  assert.equal(reviewSpecificationObjective({...proposal,turns:inquiry,bound,urgency:"IMMEDIATE"}).status,"SAFETY_FIRST");
});
