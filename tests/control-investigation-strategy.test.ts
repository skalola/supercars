import assert from "node:assert/strict";
import test from "node:test";
import {acquireControlProgram,controlInvestigationInput,followControlProgram} from "../modules/mechanic-intelligence/domain/control-investigation-strategy";
test("an acquired decision tree selects a new measurement or localizes the unsupported stage",()=>{
  const program=acquireControlProgram();
  const setup="During the same test of an active-high single-path valve, command was on. ";
  function run(facts:string) {
    const signals=controlInvestigationInput([setup+facts+" Which stage needs verification?"]);
    assert.ok(signals);
    return followControlProgram(program,signals);
  }
  assert.deepEqual(run("Measured drive was present. Independently observed response was absent."),{status:"HYPOTHESIS",stage:"response"});
  assert.deepEqual(run("Independently observed response was present. Feedback signal was absent."),{status:"HYPOTHESIS",stage:"feedback"});
  assert.deepEqual(run("Feedback signal was absent."),{status:"MISSING_EVIDENCE",stage:"response"});
  assert.deepEqual(run("Measured drive was absent. Independently observed response was present."),{status:"CONFLICT"});
  assert.equal(controlInvestigationInput([setup+"Parallel actuator. Measured drive was absent. Which stage needs verification?"]),undefined);
});
