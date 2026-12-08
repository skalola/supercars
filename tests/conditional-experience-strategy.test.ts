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

test("disjoint evidence qualifies conditional checks when no individual finding distinguishes the goal", () => {
  const cells = [
    { observations: ["unequal-vent-temperature", "matched-cooling-setpoints"], hypothesis: "zone-control", check: "compare-door-command" },
    { observations: ["unequal-vent-temperature", "different-cooling-setpoints"], hypothesis: "commanded-split", check: "retake-at-matched-settings" },
    { observations: ["equal-warm-outlets", "matched-cooling-setpoints"], hypothesis: "shared-cooling", check: "verify-two-outlet-cooling" },
    { observations: ["equal-warm-outlets", "different-cooling-setpoints"], hypothesis: "unqualified-test", check: "repeat-at-common-cooling-demand" },
  ];
  const cohort = (prefix: string) => cells.map((cell, index): VerifiedExperience => ({
    event: prefix + "-job-" + index,
    evidence: prefix + "-test-" + index,
    observations: cell.observations,
    hypothesis: cell.hypothesis,
    checks: [cell.check],
    disposition: "SUPPORTED",
  }));
  const training = [...cohort("training-a"), ...cohort("training-b")];
  const validation = cohort("independent-bench");
  const branches = acquireExperienceBranches(training, validation);
  assert.equal(branches.length, 4);
  for (const cell of cells) {
    assert.equal(matchedExperienceBranch(branches, [...cell.observations].reverse())?.check, cell.check);
    for (const observation of cell.observations) {
      assert.equal(matchedExperienceBranch(branches, [observation]), undefined);
    }
  }
  for (const first of cells) for (const second of cells) {
    if (first === second) continue;
    assert.equal(matchedExperienceBranch(branches, [...first.observations, ...second.observations]), undefined);
  }
  const [withdrawn, ...remaining] = validation;
  assert.equal(matchedExperienceBranch(acquireExperienceBranches(training, remaining), withdrawn.observations), undefined);
  assert.equal(matchedExperienceBranch(acquireExperienceBranches(training, [
    { ...withdrawn, evidence: "new-conflicting-test", hypothesis: "different-explanation" }, ...remaining,
  ]), withdrawn.observations), undefined);
});
