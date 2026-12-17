import assert from "node:assert/strict";
import { test } from "node:test";
import { assertGrants, normalized, sourceContract } from "../modules/mechanic-intelligence/infrastructure/knowledge/contracts";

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

test("normalization rejects contradictory assertion rights before the claim can enter staging", () => {
  const assertion = {
    subject: "competency:sample-competency", predicate: "EXPLAINED_BY", object: "principle:sample-principle",
    scope: "general", statement: "Synthetic evidence", conditions: [], locator: "fixture line 1", competencies: [],
  };
  const internal = ["NONCOMMERCIAL_EVALUATION", "INTERNAL_KNOWLEDGE_REVIEW", "COMPUTE"];
  assert.deepEqual(normalized({ ...assertion, uses: internal }).uses, [...internal].sort());
  assert.deepEqual(normalized({ ...assertion, uses: ["B2B_API"] }).uses, ["B2B_API"]);
  for (const restricted of ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT", "TRAINING", "SHARED_LEARNING"]) {
    assert.throws(() => normalized({ ...assertion, uses: [...internal, restricted] }), /Noncommercial evaluation assertions/);
  }
});
