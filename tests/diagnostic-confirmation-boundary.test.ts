import assert from "node:assert/strict";
import test from "node:test";
import {generalExplanationKind, validateGeneralExplanation} from "../modules/mechanic-intelligence/domain/general-engineering-explanation";

test("a request to confirm a diagnosis uses the evidence path", () => {
  assert.equal(generalExplanationKind(["The fuel pressure recovers when cold. Is a failing pump confirmed, and what else would distinguish it?"]), null);
  assert.equal(generalExplanationKind(["How does a fuel pump build pressure?"]), "THEORY");
});
test("an unverified explanation cannot certify a diagnosis or exclude an alternative", () => {
  for (const answer of ["A vacuum leak is confirmed.", "A pump fault has been ruled out."]) {
    assert.equal(validateGeneralExplanation({answer}, "UNDETERMINED").guidance, undefined);
  }
  assert.ok(validateGeneralExplanation({answer:"A vacuum leak is not confirmed."}, "UNDETERMINED").guidance);
});
