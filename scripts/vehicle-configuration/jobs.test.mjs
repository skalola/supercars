import assert from "node:assert/strict";
import test from "node:test";
import { currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";
import { resolveJobRequirements } from "./jobs.mjs";

function fixture() {
  const journal = importConfiguration({
    vehicle: { id: "example-vehicle", modelId: "example-model", year: 2020 },
  });
  const updated = reviseConfiguration(journal, {
    expectedRevision: 1,
    change: {
      kind: "RECORD_INSTALLATION", id: "reviewed-installation", slot: "service-assembly",
      effectiveAt: "2026-01-01", evidenceId: "installation-review", part: { catalogId: "assembly-catalog-id" },
    },
  });
  const configuration = currentConfiguration(updated);
  const scope = {
    vehicleId: "example-vehicle", configurationRevision: 2, installationId: "reviewed-installation",
    jobId: "synthetic-service", jobRevision: 4, status: "CONFIRMED",
  };
  return {
    configuration,
    expectedConfigurationRevision: 2,
    request: { jobId: "synthetic-service", revision: 4, kind: "MAINTENANCE" },
    definitions: [{
      id: "synthetic-service", revision: 4, kind: "MAINTENANCE", status: "PUBLISHED",
      authority: { id: "synthetic-authority", revision: "rev-b" },
      assembly: { slot: "service-assembly", catalogId: "assembly-catalog-id" },
      prerequisiteIds: ["assembly-access"],
      requirements: [
        { id: "1", itemId: "service-part", category: "PART", necessity: "REQUIRED",
          quantity: { value: 1, unit: "each" }, prerequisiteIds: [] },
        { id: "2", itemId: "single-use-fasteners", category: "HARDWARE", necessity: "REQUIRED",
          quantity: { value: 3, unit: "each" }, prerequisiteIds: ["fastener-type"] },
        { id: "3", itemId: "fluid", category: "CONSUMABLE", necessity: "REQUIRED",
          quantity: { value: 0.75, unit: "L" }, prerequisiteIds: [] },
        { id: "4", itemId: "coating", category: "CONSUMABLE", necessity: "OPTIONAL",
          quantity: { value: 15, unit: "mL" }, prerequisiteIds: ["coating-compatible"] },
      ],
    }],
    authorities: [
      { id: "synthetic-authority", revision: "rev-a", status: "SUPERSEDED", authorizedUses: ["JOB_REQUIREMENTS"] },
      { id: "synthetic-authority", revision: "rev-b", status: "ACTIVE", authorizedUses: ["JOB_REQUIREMENTS"] },
    ],
    evidence: ["assembly-access", "fastener-type"].map(id => ({ ...scope, id, kind: "JOB_PREREQUISITE" })),
  };
}

test("returns exact parts, hardware and consumable requirements against the reviewed assembly", () => {
  const input = fixture();
  const before = structuredClone(input);
  const result = resolveJobRequirements(input);
  assert.equal(result.status, "RESOLVED");
  assert.deepEqual(result.job, { id: "synthetic-service", revision: 4, kind: "MAINTENANCE" });
  assert.equal(result.installationId,"reviewed-installation");
  assert.deepEqual(result.authority, { id: "synthetic-authority", revision: "rev-b" });
  assert.deepEqual(result.requirements.slice(0, 3).map(row => row.quantity), [
    { value: 1, unit: "each" }, { value: 3, unit: "each" }, { value: 0.75, unit: "L" },
  ]);
  assert.equal(result.requirements[3].necessity, "OPTIONAL");
  assert.deepEqual(result.requirements[3].missingPrerequisiteIds, ["coating-compatible"]);
  assert.deepEqual(input, before);
});

test("a confirmed repair needs a scoped confirmation for this revision and assembly", () => {
  const input = fixture();
  input.request.kind = input.definitions[0].kind = "CONFIRMED_REPAIR";
  input.request.confirmationId = "repair-confirmation";
  assert.equal(resolveJobRequirements(input).reasons[0].code, "REPAIR_CONFIRMATION_REQUIRED");
  const confirmation = { ...input.evidence[0], id: "repair-confirmation", kind: "REPAIR_CONFIRMATION" };
  input.evidence.push({ ...confirmation, configurationRevision: 1 });
  assert.equal(resolveJobRequirements(input).reasons[0].code, "REPAIR_CONFIRMATION_REQUIRED");
  input.evidence.pop();
  input.evidence.push(confirmation);
  assert.equal(resolveJobRequirements(input).status, "RESOLVED");
  input.evidence.push(confirmation);
  assert.equal(resolveJobRequirements(input).reasons[0].code, "REPAIR_CONFIRMATION_REQUIRED");
});

for (const [label, change, code] of [
  ["stale configuration", input => { input.expectedConfigurationRevision--; }, "CONFIGURATION_REVISION_MISMATCH"],
  ["stale job", input => { input.request.revision--; }, "JOB_REVISION_UNAVAILABLE"],
  ["ambiguous job", input => { input.definitions.push({ ...input.definitions[0], revision: 5 }); }, "JOB_REVISION_UNAVAILABLE"],
  ["withdrawn job", input => { input.definitions[0].status = "WITHDRAWN"; }, "JOB_REVISION_UNAVAILABLE"],
  ["superseded source", input => { input.definitions[0].authority.revision = "rev-a"; }, "AUTHORITY_REVISION_UNAVAILABLE"],
  ["revoked source grant", input => { input.authorities[1].authorizedUses = []; }, "AUTHORITY_REVISION_UNAVAILABLE"],
  ["duplicate active source", input => { input.authorities[0].status = "ACTIVE"; }, "AUTHORITY_REVISION_UNAVAILABLE"],
  ["unknown assembly", input => { input.configuration.installed = []; }, "INSTALLED_ASSEMBLY_UNCONFIRMED"],
  ["disputed installation", input => { input.configuration.installed[0].status = "DISPUTED"; }, "INSTALLED_ASSEMBLY_UNCONFIRMED"],
  ["different installed assembly", input => { input.configuration.installed[0].part.catalogId = "unrelated"; }, "INSTALLED_ASSEMBLY_UNCONFIRMED"],
  ["ambiguous slot", input => { input.configuration.installed.push(input.configuration.installed[0]); }, "INSTALLED_ASSEMBLY_UNCONFIRMED"],
  ["missing required hardware prerequisite", input => { input.evidence.pop(); }, "JOB_PREREQUISITES_MISSING"],
  ["cross-vehicle evidence", input => { input.evidence[0].vehicleId = "other"; }, "JOB_PREREQUISITES_MISSING"],
  ["fractional hardware count", input => { input.definitions[0].requirements[1].quantity.value = 2.5; }, "INVALID_AUTHORITATIVE_REQUIREMENTS"],
  ["nonfinite consumable quantity", input => { input.definitions[0].requirements[2].quantity.value = Infinity; }, "INVALID_AUTHORITATIVE_REQUIREMENTS"],
]) {
  test(label, () => {
    const input = fixture();
    change(input);
    const result = resolveJobRequirements(input);
    assert.deepEqual([result.status, result.reasons[0].code, result.requirements], ["UNRESOLVED", code, []]);
  });
}

test("a reviewed installation with unresolved attributes cannot admit a job", () => {
  const input = fixture();
  input.configuration.installed[0].unresolvedAttributes = ["mounting interface"];
  assert.equal(resolveJobRequirements(input).reasons[0].code, "INSTALLED_ASSEMBLY_UNCONFIRMED");
});
