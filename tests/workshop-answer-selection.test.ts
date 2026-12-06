import test from "node:test";
import assert from "node:assert/strict";
import { applyCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";
import { engineeringCalculation } from "../modules/mechanic-intelligence/domain/engineering-calculation";
import { coolingFanCommand } from "../modules/mechanic-intelligence/domain/cooling-fan-command";

const selection = { method: "none", passage: "none", contradiction: "none", facts: [] };

test("the requested electrical quantity constrains both the planner and execution", () => {
  const facts = "The load draws 3 A with 9 V across it. ";
  const power = [facts + "What is the electrical power?"];
  const resistance = [facts + "What is its resistance?"];
  const op = (id: string) => id.split(" ")[0];
  assert.deepEqual(planChoices(power).choices.map(op), ["power"]);
  assert.deepEqual(planChoices(resistance).choices.map(op), ["resistance"]);
  assert.equal(applyCognitiveSelection(power, { ...selection, calculation: planChoices(resistance).choices[0] }, []), null);
  assert.deepEqual(planChoices([facts + "What power in ohms?"]).choices, []);
  assert.match(engineeringCalculation("A heater carries 2 amps with 8 volts measured directly across it. What power is it using?")!.title, /16 W/);
});

test("arithmetic alone cannot stand in for an interpretation", () => {
  const prefix = "A reading was 30 psi and later 10 psi. ";
  const selected = { ...selection, calculation: "difference q0 q1" };
  assert.equal(applyCognitiveSelection([prefix + "What does that suggest?"], selected, []), null);
  assert.equal(applyCognitiveSelection([prefix + "By how much did it decrease?"], selected, [])?.calculations[0].value, 20);
});

test("a commanded fan needs an observed nonresponse from the same test", () => {
  const commanded = "we commanded the cooling fan on";
  const ask = "what should we check?";
  assert.match(coolingFanCommand(commanded + ". it remained still", ask)?.detail ?? "", /feed and ground under load/);
  for (const other of ["the blades turned", "the second fan stayed still", "it might have remained still", "it stayed still yesterday"])
    assert.equal(coolingFanCommand(commanded + ". " + other, ask), undefined);
  assert.equal(coolingFanCommand("we plan to command the radiator fan on. the blades stayed still", ask), undefined);
});

test("an unqualified idle-heavy correction supports a conditional check only", () => {
  const inquiry = "At operating temperature, combined trim was +16% at idle and +4% at steady 2000 rpm. What does this pattern indicate?";
  const answer = engineeringCalculation(inquiry);
  assert.match(answer?.detail ?? "", /same bank.*MAF.*closed loop/);
  assert.match(answer!.detail, /intake leak test/);
  assert.doesNotMatch(engineeringCalculation(inquiry.replace("+16%", "+3%"))?.detail ?? "", /intake leak test/);
  assert.doesNotMatch(engineeringCalculation(inquiry.replace("at idle", "at idle on bank 1").replace("2000 rpm", "2000 rpm on bank 2"))?.detail ?? "", /intake leak test/);
});

test("reported outward airflow identifies the outlet without treating supplied air as leakage", async () => {
  const { cylinderLeakFindings } = await import("../modules/mechanic-intelligence/domain/cylinder-leak-findings");
  for (const phrase of ["air flowed out through the throttle opening", "air emerged from the inlet", "air came out of the intake"])
    assert.deepEqual(cylinderLeakFindings(phrase).map(f => f.path.label), ["intake valve sealing"]);
  for (const phrase of ["air flows into the intake", "if air came out of the intake", "air did not flow out of the intake", "air came out of the intake yesterday"])
    assert.equal(cylinderLeakFindings(phrase).length, 0);
});
