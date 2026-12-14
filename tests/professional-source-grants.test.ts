import assert from "node:assert/strict";
import { test } from "node:test";
import { assertGrants, sourceContract } from "../modules/mechanic-intelligence/infrastructure/knowledge/contracts";

const source = {
  code: "evaluation-fixture",
  revision: "1",
  name: "Synthetic permission fixture",
  url: "https://example.invalid/source",
  license: "Explicit evaluation permission",
  rightsReference: "Independent synthetic fixture",
  organizationId: null,
  approvedUses: ["STORE", "NONCOMMERCIAL_EVALUATION", "INTERNAL_KNOWLEDGE_REVIEW"],
};

test("noncommercial source registration rejects incompatible grants", () => {
  assert.equal(sourceContract.safeParse(source).success, true);
  for (const grant of ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT", "TRAINING", "SHARED_LEARNING"]) {
    assert.equal(sourceContract.safeParse({ ...source, approvedUses: [...source.approvedUses, grant] }).success, false, grant);
  }
});

test("a conflicting imported grant cannot authorize service or provider access", () => {
  assert.doesNotThrow(() => assertGrants({ ...source, active: true }, "STORE", "INTERNAL_KNOWLEDGE_REVIEW"));
  for (const grant of ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT", "TRAINING", "SHARED_LEARNING"]) {
    assert.throws(() => assertGrants({ active: true, approvedUses: [...source.approvedUses, grant] }, grant), /Source rights/);
  }
});
