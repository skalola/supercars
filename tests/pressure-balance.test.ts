import assert from "node:assert/strict";
import test from "node:test";
import { pressureBalance } from "../modules/mechanic-intelligence/domain/pressure-balance";

const objective = "What force margin does the piston have against the load?";
const evaluate = (facts: string) => pressureBalance([facts, objective]);

test("uses measured differential pressure, effective area, and opposing load", () => {
  const result = evaluate("Measured differential pressure is 650 kPa while applying. Effective piston area is 2 cm². Measured opposing load is 0.16 kN.");
  assert.match(result!.detail, /130 N of ideal hydraulic force.*30 N shortfall/);
  assert.match(result!.detail, /does not establish actual movement/);
});

test("uses atmospheric return only with explicitly gauge chamber pressure", () => {
  const facts = "Working pressure is 1.4 MPa gauge while applying. The return is open to atmosphere. Effective piston area is 95 mm². Resisting force is 115 N.";
  assert.match(evaluate(facts)!.detail, /133 N.*18 N surplus/);
  const unsourcedReference = evaluate(facts.replace(" MPa gauge", " MPa"));
  assert.match(unsourcedReference!.detail, /If the reported working pressure is gauge.*133 N.*18 N surplus.*conditional estimate/);
  assert.match(unsourcedReference!.nextChecks.join(" "), /differential pressure/);
  const absoluteReference = evaluate(facts.replace(" MPa gauge", " MPa absolute"));
  assert.doesNotMatch(absoluteReference!.detail, /133 N|conditional estimate/);
});

test("subtracts simultaneously measured opposing pressures only on a common reference and equal areas", () => {
  const facts = "Apply pressure is 1.6 MPa. Return pressure is 400 kPa. Both pressures are gauge. The piston has equal effective areas. Effective area is 250 mm^2. Opposing force is 250 N. The readings were recorded at the same operating point.";
  assert.match(evaluate(facts)!.detail, /300 N.*50 N surplus/);
  for (const bad of [facts.replace("Both pressures are gauge.", ""), facts.replace("equal effective areas", "unequal areas")]) {
    assert.match(evaluate(bad)!.nextChecks.join(" "), /differential pressure/);
  }
});

test("does not treat remote pressure, a rating, or an unmatched event as measured evidence", () => {
  const facts = "A hydraulic cylinder was commanded. Supply pressure is 2 MPa upstream. The rated opposing load is 300 N. Effective piston area is 100 mm².";
  const result = evaluate(facts)!;
  assert.match(result.nextChecks.join(" "), /remote supply.*opposing load.*same commanded event/);
  assert.doesNotMatch(result.detail, /\b\d+ N\b/);
});

test("rejects ambiguous and nonphysical readings", () => {
  const common = "Differential pressure is -0.5 MPa while applying. Effective piston area is 100 mm². Opposing load is 50 N.";
  assert.match(evaluate(common)!.nextChecks.join(" "), /differential pressure/);
  assert.match(evaluate(common.replace("-0.5", "0.5") + " Differential pressure is 0.7 MPa.")!.nextChecks.join(" "), /differential pressure/);
});

test("does not borrow a vent condition from a different operating phase", () => {
  const result = evaluate("Working pressure was 1.1 MPa gauge while applying. The return was open to atmosphere before the test. Effective area is 310 mm². Opposing load is 290 N.");
  assert.match(result!.nextChecks.join(" "), /differential pressure/);
  assert.doesNotMatch(result!.detail, /\b\d+ N\b/);
});

test("a diagnostic request to distinguish binding from inadequate force is not a quantitative margin objective", () => {
  assert.equal(pressureBalance([
    "The supply pressure was recorded with the outlet sealed. The installed hydraulic actuator did not move. No local pressure was recorded during that command.",
    "Does that evidence prove binding, or what would distinguish resistance from insufficient delivered force?",
  ]), undefined);
});
