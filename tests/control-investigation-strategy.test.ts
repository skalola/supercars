import assert from "node:assert/strict";
import test from "node:test";
import {acquireControlProgram,controlInvestigationInput,followControlProgram,verifyControlExecution,stages,type Signals} from "../modules/mechanic-intelligence/domain/control-investigation-strategy";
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

test("independent physical fixtures transfer the learned sequence across actuation architectures", () => {
  const program = acquireControlProgram();
  const fixtures = [
    {
      name: "electromagnetic relay",
      measure(fault: string) {
        const voltage = fault === "drive" ? 0 : 12;
        const current = voltage / 80;
        const force = fault === "response" ? 0 : current * current * 450;
        const contactVoltage = force > 2 && fault !== "feedback" ? 5 : 0;
        return [voltage > 8, force > 2, contactVoltage > 3];
      },
    },
    {
      name: "hydraulic cylinder",
      measure(fault: string) {
        const pressure = fault === "drive" ? 0 : 400_000;
        const pistonForce = pressure * 0.002;
        const travel = fault === "response" ? 0 : Math.max(0, pistonForce - 200) / 30_000;
        const sensorVoltage = fault === "feedback" ? 0 : travel * 150;
        return [pressure > 200_000, travel > 0.01, sensorVoltage > 1];
      },
    },
  ];
  for (const fixture of fixtures) {
    let measurementsUsed = 0;
    for (const fault of [...stages, "none"]) {
      const readings = fixture.measure(fault);
      const signals: Signals = {};
      for (let count = 0; count <= stages.length; count++) {
        const execution = verifyControlExecution(program, signals);
        assert.ok(execution, fixture.name);
        const result = execution.result;
        if (result.status === "HYPOTHESIS") {
          assert.equal(result.stage, fault, fixture.name);
          assert.deepEqual(execution.hypotheses, [fault]);
          measurementsUsed += count;
          break;
        }
        assert.equal(result.status, "MISSING_EVIDENCE");
        assert.ok(count < stages.length, fixture.name);
        signals[result.stage] = readings[stages.indexOf(result.stage)];
      }
    }
    assert.equal(measurementsUsed, 8, fixture.name);
  }
});

test("a valid-shaped but incorrect program cannot publish a finding", () => {
  assert.equal(verifyControlExecution({stop:"drive"}, {drive:true}), undefined);
  assert.equal(verifyControlExecution({stop:"response"}, {drive:true}), undefined);
  assert.deepEqual(verifyControlExecution(acquireControlProgram(), {feedback:true})?.result,
    {status:"HYPOTHESIS", stage:"none"});
});

test("control reuse declines different operating conditions and conflicting objectives", () => {
  const question = "During the same test of an active-high single-path valve, command was on. Measured drive was present. Which stage needs independent verification?";
  assert.ok(controlInvestigationInput([question]));
  for (const objective of [
    "Which signal stage should we check next?",
    "Where does the signal drop out?",
    "What measurement would help isolate the discrepancy?",
  ]) assert.ok(controlInvestigationInput([question.replace("Which stage needs independent verification?", objective)]));
  for (const candidate of [
    question.replace("same test", "different tests"),
    question.replace("single-path", "parallel"),
    question.replace("an active-high", "a not active-high"),
    question.replace("Which stage needs independent verification?", "Is it safe to drive?"),
    question + " Can I bypass the feedback sensor?",
    question.replace("Which stage needs independent verification?", "Which stage needs independent verification and should I replace it?"),
  ]) assert.equal(controlInvestigationInput([candidate]), undefined);
});
