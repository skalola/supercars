import assert from "node:assert/strict";
import test from "node:test";
import { engineeringObservationState } from "../modules/mechanic-intelligence/domain/engineering-perception";
import { resolveEngineeringRequest } from "../modules/mechanic-intelligence/domain/physics/engineering-request";

for (const audience of ["OWNER", "SHOP"] as const) {
  test(audience + " retains the prior objective and distinguishes the initial and final readings", () => {
    const question = "The oil temperature rose from 50 °F to 95 °F. What is the magnitude of the temperature change in Celsius?";
    for (const [correction, expected] of [["Correction: the final reading was 86 °F.",20],["Correction: the initial reading was 59 °F.",20]] as const) {
      const result = resolveEngineeringRequest([question, correction], audience);
      assert.equal(result?.title, "Temperature change magnitude: " + expected + " Δ°C");
    }
  });
}
test("a correction preserves ambiguity between multiple reported transitions", () => {
  const state = engineeringObservationState(["Pressure rose from 14 psi to 27 psi. It fell from 27 psi to 16 psi.",
    "Correction: the final reading was 18 psi."]);
  assert.equal(state.revisedFrom.size, 0);
  assert.ok(state.unresolved.size > 0);
});
