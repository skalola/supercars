import assert from "node:assert/strict";
import test from "node:test";
import {acquireControlProgram,controlInvestigationInput,followControlProgram,verifyControlExecution,stages,type Signals,acquireParallelExperience,parallelInvestigationInput,verifyParallelExecution,type ParallelSignals} from "../modules/mechanic-intelligence/domain/control-investigation-strategy";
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

test("the acquired parallel strategy transfers between hydraulic and electrical conservation fixtures", () => {
  const {program, verifiedCases} = acquireParallelExperience();
  assert.equal(verifiedCases, 27);
  const mechanisms = [
    (a: boolean, b: boolean) => {
      const branchA = a ? 120 / 8 : 0;
      const branchB = b ? 90 / 6 : 0;
      return [branchA, branchB, branchA + branchB];
    },
    (a: boolean, b: boolean) => {
      const branchA = a ? (13.4 - 12.8) / 0.15 : 0;
      const branchB = b ? (13.2 - 12.8) / 0.25 : 0;
      return [branchA, branchB, branchA + branchB];
    },
  ];
  for (const measure of mechanisms) {
    for (const a of [false, true]) for (const b of [false, true]) {
      const readings = measure(a, b);
      const signals: ParallelSignals = {total: readings[2] > 0};
      const expected = a ? b ? "both" : "a-only" : b ? "b-only" : "neither";
      for (let remaining = 2; remaining >= 0; remaining--) {
        const result = verifyParallelExecution(program, signals);
        assert.ok(result);
        if (result.status === "HYPOTHESIS") {
          assert.equal(result.hypothesis, expected);
          break;
        }
        assert.equal(result.status, "MISSING_EVIDENCE");
        assert.ok(remaining);
        signals[result.stage] = readings[result.stage === "branchA" ? 0 : result.stage === "branchB" ? 1 : 2] > 0;
      }
    }
  }
  assert.equal(verifyParallelExecution({stop:"both"}, {total:true}), undefined);
  assert.equal(verifyParallelExecution(program, {total:false, branchB:true})?.status, "CONFLICT");
});

test("parallel applicability requires a declared steady topology and a contribution objective", () => {
  const hydraulic = "Two parallel pumps feed a common outlet at steady state with no reverse flow. Branch A flow is zero. Common outlet flow is positive. Which branch is contributing flow?";
  const electrical = "Two parallel supplies feed a common bus at steady state with no backfeed. Branch B current is positive. Combined bus current is positive. What measurement should we check next?";
  assert.deepEqual(parallelInvestigationInput([hydraulic]), {branchA:false,total:true});
  assert.deepEqual(parallelInvestigationInput([electrical]), {branchB:true,total:true});
  for (const disallowed of [
    hydraulic.replace("no reverse flow", "reverse flow"),
    hydraulic.replace("steady state", "different tests"),
    hydraulic.replace("Two parallel", "Two series"),
    hydraulic.replace("Which branch is contributing flow?", "Should I replace pump A?"),
    hydraulic + " Which part should I buy?",
    electrical.replace("Branch B current is positive.", "Branch B current is positive. Branch B current is zero."),
  ]) assert.equal(parallelInvestigationInput([disallowed]), undefined);
});

test("parallel numeric reports bind compatible units and preserve a single contribution objective", () => {
  const electrical = "Two parallel feeds supply a common bus at a steady operating point with no backfeed. First feed reads 400 mA. Second feed measures 0.6 A. Common bus reads 1 A. Can you tell me which feeds are supplying the load?";
  const fluid = "Two parallel pumps supply a common outlet at steady state with no reverse flow. Pump A delivers 0 L/min. Combined outlet measures 9.5 litres per minute. Which pump is feeding the outlet?";
  assert.deepEqual(parallelInvestigationInput([electrical]), {branchA:true,branchB:true,total:true});
  assert.deepEqual(parallelInvestigationInput([fluid]), {branchA:false,total:true});
  const {program} = acquireParallelExperience();
  assert.equal(verifyParallelExecution(program, parallelInvestigationInput([fluid])!)?.status, "HYPOTHESIS");
  for (const disallowed of [
    electrical.replace("400 mA", "400 mV"),
    electrical.replace("1 A", "10 A"),
    electrical.replace("Second feed measures 0.6 A. ", "").replace("1 A", "0.3 A"),
    fluid.replace("0 L/min", "10 L/min"),
    electrical.replace("0.6 A", "-0.6 A"),
    fluid.replace("9.5 litres per minute", "9.5 A"),
    fluid.replace("Which pump is feeding the outlet?", "Which pump is feeding the outlet and do I need to replace it?"),
  ]) assert.equal(parallelInvestigationInput([disallowed]), undefined);
});
