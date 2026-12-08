import assert from "node:assert/strict";
import test from "node:test";
import { generalExplanationKind, validateGeneralExplanation } from "../modules/mechanic-intelligence/domain/general-engineering-explanation";
import { engineeringObservationState } from "../modules/mechanic-intelligence/domain/engineering-perception";
import { reviewCognitiveSelection } from "../modules/mechanic-intelligence/domain/cognitive-investigation";
import { planChoices } from "../modules/mechanic-intelligence/domain/engineering-plan-options";

const selection = {calculation:"none",passage:"none",method:"none",contradiction:"none",facts:[]};

test("eligible conceptual explanations preserve useful findings and withhold unsupported actions or specifications", () => {
  assert.ok(generalExplanationKind(["Describe how oil viscosity changes the resistance to flow."]));
  assert.ok(!generalExplanationKind(["Which oil is specified for my vehicle?"]));
  assert.ok(!generalExplanationKind(["Can I drive if the wheel is loose?"]));
  assert.ok(!generalExplanationKind(["Which brake pad fits this car?"]));
  assert.ok(!generalExplanationKind(["How much current is drawn at 12 V?"]));
  assert.ok(!generalExplanationKind(["What is the capital of North Carolina?"]));
  assert.equal(generalExplanationKind(["My engine hesitates only when cold. What might explain it?"]),"HYPOTHESIS");
  assert.equal(validateGeneralExplanation({answer:"A failed pump causes your hesitation."},"UNDETERMINED","HYPOTHESIS").status,"UNCONFIRMED_DIAGNOSIS");
  const prefix = "Oil viscosity is a measure of its resistance to flow.";
  for (const unsupported of ["Use a different grade.", "The factory spec is 18 psi.", "You should drive it."]) {
    const result = validateGeneralExplanation({ answer: prefix + " " + unsupported },"UNDETERMINED");
    assert.equal(result.guidance?.detail,prefix);
    assert.equal(result.withheld,1);
    assert.deepEqual(result.guidance.sources,[]);
  }
});

test("updated measurements across systems retain provenance and superseded values never reach a tool", () => {
  for (const [label,unit,alternate] of [["line pressure","kPa","bar"],["motor voltage","mV","V"],["rotor thickness","mm","mm"],["outlet temperature","°C","°F"]]) {
    const turns = [`The ${label} reads 32 ${unit}.`,`Correction: it reads 24 ${alternate}. Is this within the specified range of 20 through 28 ${alternate}?`];
    const state = engineeringObservationState(turns);
    assert.equal(state.superseded.get("q0"),"q1");
    assert.ok(!state.active.some(q=>q.id === "q0"));
    assert.equal(state.active[0].quote,`24 ${alternate}`);
    assert.equal(state.active[0].turn,1);
    assert.ok(planChoices(turns).choices.every(c=>!c.split(" ").includes("q0")));
  }
  const ambiguous = engineeringObservationState(["Left sensor: 3 V. Right sensor: 4 V.","Correction: it was 2 V."]);
  assert.equal(ambiguous.unresolved.size,3);
  assert.equal(ambiguous.active.length,0);
});

test("truthful abstention, invalid reasoning and invalid transport payloads produce distinct statuses", () => {
  const turns = ["The lamp draws 2 A with 12 V across it. What is its power?"];
  assert.equal(reviewCognitiveSelection(turns, null, [], "SHOP").status,"EXECUTION_FAILURE");
  assert.equal(reviewCognitiveSelection(turns,selection,[],"SHOP").status,"MISSING_EVIDENCE");
  assert.equal(reviewCognitiveSelection(turns,{...selection, calculation:"voltage q0 q8"},[],"SHOP").status,"INVALID_ENGINEERING");
  const choice = planChoices(turns).choices.find(c=>c.startsWith("power "))!;
  assert.ok(choice);
  const result = reviewCognitiveSelection(turns,{...selection, calculation:choice, passage:"e7", facts:[{kind:"condition",span:"s99"}]},[],"SHOP");
  assert.equal(result.status,"VALIDATED");
  assert.equal(result.reason,"INDEPENDENT_CALCULATION_RETAINED");
  assert.equal(result.result?.calculations[0].value,24);
  assert.ok(!planChoices(["A 12 V source feeds a 2 ohm and a 4 ohm resistor in series. What is the current?"]).choices.some(c=>c.startsWith("current ")));
});
