import test from "node:test";
import assert from "node:assert/strict";
import { prepareCognitiveSelection, reviewCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

const base = { method: "none", contradiction: "none", passage: "none", facts: [] };
for (const role of ["SHOP", "OWNER"] as const) {
  test(role + " verifies separately nominated operations against source readings", () => {
    const turns = ["Input fell from 15 V to 8 V. Output fell from 10 V to 6 V. What are both differences?"];
    const result = reviewCognitiveSelection(turns, {...base, calculation:"difference q0 q1", additionalCalculations:["difference q2 q3"]}, [], role);
    assert.deepEqual(result.result?.calculations.map(c => c.value), [7,4]);
    assert.equal(reviewCognitiveSelection(turns, {...base, calculation:"difference q0 q1", additionalCalculations:["invented q2 q3"]}, [], role).status, "INVALID_ENGINEERING");
  });
  test(role + " solves independent objectives with three existing operations", () => {
    const turns = ["A heater has 12 V across its terminals and draws 3 A at the same instant. What electrical power does it consume? An ideal fixed 4:1 reduction receives 2800 rpm. What output speed is expected? A reservoir collected 200 mL in 10 seconds. What is the flow rate?"];
    const answer = resolveEngineeringRequest(turns, role);
    assert.equal(answer?.objectives?.length, 3);
    assert.equal(answer.status, "VALIDATED");
    for (const value of ["36 W","700 rpm","0.00002"]) assert.ok(answer.title.includes(value));
  });
}
test("an early cylinder pressure observation survives intervening workshop facts", () => {
  const records = Array.from({length: 10}, (_, i) => `Cylinder ${i+1} dry compression was ${150+i} psi.`);
  const data = JSON.parse(prepareCognitiveSelection([...records, "What was cylinder 1 dry compression?"], [], "SHOP").user);
  assert.ok(data.workshop.some((fact: {spans:string[]}) => fact.spans.includes("s0")));
  assert.ok(data.workshop.length > 6);
});
