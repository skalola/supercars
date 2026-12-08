import assert from "node:assert/strict";
import test from "node:test";
import {acquireExperienceBranches,matchedExperienceBranch,type VerifiedExperience} from "../modules/mechanic-intelligence/domain/conditional-experience-strategy";
const trial=(i:number,response:boolean):VerifiedExperience=>({event:"event"+i,evidence:"proof"+i,
  observations:[response?"independent-motion":"no-independent-motion","command-present"],
  checks:[response?"compare-feedback":"verify-delivery"], hypothesis:response?"sensor":"actuation",
  disposition:"SUPPORTED"});
test("held-out events qualify alternative explicit observations while ambiguous or missing evidence abstains",()=>{
  const train=[trial(1,true),trial(2,true),trial(3,false),trial(4,false)];
  const validation=[trial(5,false),trial(6,true)];
  const branches=acquireExperienceBranches(train,validation);
  assert.equal(branches.length,2);
  assert.equal(matchedExperienceBranch(branches,["command-present","independent-motion"])?.check,"compare-feedback");
  assert.equal(matchedExperienceBranch(branches,["no-independent-motion"])?.check,"verify-delivery");
  assert.equal(matchedExperienceBranch(branches,["command-present"]),undefined);
  assert.equal(matchedExperienceBranch(branches,["independent-motion","no-independent-motion"]),undefined);
  assert.deepEqual(acquireExperienceBranches(train,[train[0],validation[0]]),[]);
  assert.deepEqual(acquireExperienceBranches(train,[{...validation[0],hypothesis:"sensor"},validation[1]]),[]);
});
