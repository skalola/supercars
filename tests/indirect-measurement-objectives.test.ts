import test from "node:test";
import assert from "node:assert/strict";
import { diagnosticEvidenceGap } from "../modules/mechanic-intelligence/domain/diagnostic-evidence-gap";

test("gear requests do not establish a measured outcome", () => {
  const inquiry = "The TCM requested fifth gear. Did that prove the gear engaged?";
  assert.match(diagnosticEvidenceGap([inquiry])?.detail ?? "",/input and output shaft speeds/);
  for (const other of ["The TCM never requested fifth gear.","The TCM requested fifth gear. Input and output speeds were also recorded."])
    assert.equal(diagnosticEvidenceGap([other+" Did that prove the gear engaged?"]),undefined);
});
test("a wear observation cannot supply an alignment sign", () => {
  const inquiry = "One tyre has feathered tread. Does that prove toe-in?";
  assert.match(diagnosticEvidenceGap([inquiry])?.detail ?? "",/individual toe/);
  assert.equal(diagnosticEvidenceGap([inquiry.replace("feathered tread","feathered tread and measured positive toe")]),undefined);
});
