import assert from "node:assert/strict";
import test from "node:test";
import { actuationEvidenceGap } from "../modules/mechanic-intelligence/domain/physics/actuation-evidence";
import { investigateEngineeringObjectives } from "../modules/mechanic-intelligence/domain/investigate-engineering-objectives";

test("the command-to-response prerequisite transfers across components and phrasings", t => {
  const cases = [
    ["The scan tool commanded the left fuel pump on at idle. Does that establish that it delivered fuel?", "left fuel pump", /outlet pressure or delivered flow.*idle/],
    ["The radiator fan was commanded on. The scanner displayed radiator fan speed. Can we verify the radiator fan actually spun?", "radiator fan", /fan rotation.*independent observation/],
    ["The technician requested the left blend door open. Does that prove the left blend door actually moved?", "left blend door", /travel of the door or flap itself/],
    ["The controller recorded a command for the oil-control solenoid. Is that enough to confirm actual current reached the oil-control solenoid?", "oil-control solenoid", /control signal and coil current/],
  ] as const;
  for (const [question, component, expectation] of cases) {
    for (const audience of ["OWNER", "SHOP"] as const) {
      const result = investigateEngineeringObjectives({turns:[question], audience, stage:"G", allowMeasurementTools:true});
      assert.equal(result?.status, "MISSING_EVIDENCE", question);
      assert.match(result.detail, expectation);
      assert.deepEqual(result.calculations, []);
      assert.ok("kind" in result.request && result.request.kind === "ACTUATION_EVIDENCE_GAP");
      assert.ok("component" in result.request && result.request.component === component);
      if (audience === "OWNER") t.diagnostic(JSON.stringify({request:result.request, detail:result.detail}));
    }
  }
});

test("matched motion cannot stand in for delivered flow or an actuator fault", t => {
  const pump = "The scan tool commanded the left fuel pump on during the first run. An independent video showed the left fuel pump impeller rotating during the same run.";
  const missing = actuationEvidenceGap([pump + " Does that confirm the left fuel pump delivered fuel?"]);
  assert.match(missing?.detail ?? "", /outlet pressure or delivered flow/);
  assert.equal(actuationEvidenceGap([pump + " Does that confirm the left fuel pump impeller rotated?"]), undefined);
  const fan = "The condenser fan was commanded on. An independent video showed the condenser fan rotating during the same run.";
  assert.match(actuationEvidenceGap([fan + " Does that confirm actual airflow?"])?.detail ?? "", /airflow through the fan/);

  const linkage = "The controller requested the left blend door open during the first run. An independent camera observed left blend door travel during the same run.";
  const failed = actuationEvidenceGap([linkage + " Does that prove the left blend door actuator failed?"]);
  assert.deepEqual(failed?.request.obligations.map(item => item.kind), ["drive"]);
  assert.match(failed?.detail ?? "", /delivered control signal and supply under load/);
  t.diagnostic(JSON.stringify([missing?.request, failed?.request]));
});

test("a measured signal at the controlled component closes only the input evidence gap", t => {
  const command = "The controller requested the oil-control solenoid on during the first run.";
  const input = " The loaded supply and ground were measured at the oil-control solenoid connector during the same run.";
  assert.equal(actuationEvidenceGap([command + input + " Does this confirm power actually reached the oil-control solenoid?"]), undefined);
  const missing = actuationEvidenceGap([command + input + " Does this establish the oil-control solenoid opened?"]);
  assert.deepEqual(missing?.request.obligations.map(item => item.kind), ["motion"]);
  assert.match(missing?.detail ?? "", /travel of the valve mechanism/);
  t.diagnostic(JSON.stringify(missing?.request));
});

test("the graph records why independent evidence fails to match the commanded event", t => {
  const command = "The scan tool commanded the left fuel pump on hot during the first run.";
  const question = "Does that establish the left fuel pump delivered fuel?";
  for (const [report, reason] of [
    ["An independent gauge measured outlet pressure at the right fuel pump during the same run.", "different component"],
    ["An independent gauge measured outlet pressure at the left fuel pump cold during the same run.", "different operating condition"],
    ["An independent gauge measured outlet pressure at the left fuel pump during the second run.", "different test"],
    ["An independent gauge measured outlet pressure at the left fuel pump.", "unconfirmed test pairing"],
  ]) {
    const turns = [command, report + " " + question];
    const result = actuationEvidenceGap(turns);
    assert.equal(result?.status, "MISSING_EVIDENCE");
    const rejected = result.request.candidates.find(candidate => candidate.kind === "effect");
    assert.equal(rejected?.comparison, reason);
    assert.ok(rejected && turns[rejected.source.turn].slice(rejected.source.start, rejected.source.end).includes("measured outlet pressure"));
    t.diagnostic(JSON.stringify(result.request));
  }
  assert.equal(actuationEvidenceGap([command,
    "An independent gauge measured outlet pressure at the left fuel pump during the same run. " + question]), undefined);
});

test("hypotheses and unperformed commands do not create evidence nodes", () => {
  for (const question of [
    "Suppose the controller commanded the left fuel pump on. Does that prove it delivered fuel?",
    "The controller did not command the left pump on. Does that prove the pump delivered fuel?",
    "The fan is supposed to be commanded on. Does that prove it spun?",
    "The radiator fan was commanded on. How do I bridge its electrical connector?",
    "The radiator fan was commanded on. Does that prove the refrigerant charge is correct?",
  ]) assert.equal(actuationEvidenceGap([question]), undefined, question);
});

test("only independent responses on the command's component and event close the evidence gap", () => {
  let cases = 0;
  for (const [component, observation, objective] of [
    ["fuel pump", "outlet pressure at the", "delivered fuel"],
    ["radiator fan", "rotation of the", "actually spun"],
    ["blend door", "travel of the", "actually moved"],
  ]) {
    for (const side of ["left", "right"]) {
      for (const sameComponent of [true, false]) {
        for (const sameTest of [true, false]) {
          for (const independent of [true, false]) {
            for (const actor of ["scan tool", "controller"]) {
              const otherSide = sameComponent ? side : side === "left" ? "right" : "left";
              const report = `The ${actor} commanded the ${side} ${component} on during the first run. ` +
                (independent ? "An independent instrument measured " : "The scan tool displayed ") +
                `${observation} ${otherSide} ${component} during the ${sameTest ? "first" : "second"} run. ` +
                `Does that confirm the ${side} ${component} ${objective}?`;
              assert.equal(Boolean(actuationEvidenceGap([report])), !(sameComponent && sameTest && independent), report);
              cases++;
            }
          }
        }
      }
    }
  }
  assert.equal(cases, 96);
});
