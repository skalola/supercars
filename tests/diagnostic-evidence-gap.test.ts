import assert from "node:assert/strict";
import test from "node:test";
import { diagnosticEvidenceGap } from "../modules/mechanic-intelligence/domain/diagnostic-evidence-gap";
import { assessBundledIntervention } from "../modules/mechanic-intelligence/domain/intervention-identifiability";

test("retest comparison requires the same symptom and different conditions", () => {
  const report = "A knock occurred only during hot idle. The knock was absent during a cold idle retest. Does that verify the repair?";
  assert.equal(diagnosticEvidenceGap([report])?.status, "MISSING_EVIDENCE");
  for (const variant of [report.replace("cold", "hot"), report.replace("knock was", "leak was")])
    assert.equal(diagnosticEvidenceGap([variant]), undefined);
});

test("unknown reference must belong to the queried device", () => {
  const report = "The feed reads 10 V relative to chassis ground. No reading was taken relative to controller ground. Can we determine voltage across the controller?";
  assert.equal(diagnosticEvidenceGap([report])?.status, "MISSING_EVIDENCE");
  assert.equal(diagnosticEvidenceGap([report.replace("controller ground", "radio ground")]), undefined);
});

test("joint-change attribution requires matching observed outcome", () => {
  const report = "A guide and a spring were adjusted together. The noise disappeared. Can this identify which change stopped the noise?";
  assert.equal(assessBundledIntervention([report])?.status, "MISSING_EVIDENCE");
  assert.equal(assessBundledIntervention([report.replace("stopped the noise", "stopped the leak")]), undefined);
});
