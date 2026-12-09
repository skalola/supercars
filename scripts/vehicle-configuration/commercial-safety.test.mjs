import assert from "node:assert/strict";
import test from "node:test";
import {
  assessPhysicalSafety,
  verifyProtectivePublication,
} from "../mechanic-transfer/physical-safety-assessment.mjs";
import { currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";
import { evaluateFitment } from "./fitment.mjs";
import { resolveJobRequirements } from "./jobs.mjs";

function fixture() {
  const original = importConfiguration({ vehicle: { id: "vehicle", modelId: "model", year: 2020 } });
  const journal = reviseConfiguration(original, {
    expectedRevision: 1,
    change: {
      kind: "RECORD_INSTALLATION", id: "installed-a", slot: "assembly",
      part: { catalogId: "assembly-a" }, effectiveAt: "2026-01-01", evidenceId: "inspection",
    },
  });
  const configuration = currentConfiguration(journal);
  const source = { id: "catalog", revision: 1, status: "PUBLISHED", uses: ["FITMENT"] };
  const assertion = {
    id: "direct-fit", kind: "FITMENT", decision: "DIRECT",
    partId: "service-part", position: "assembly", vehicleId: "vehicle",
    configurationRevision: 2, sourceId: "catalog", sourceRevision: 1, requirements: [],
  };
  const fitment = {
    configuration, partId: "service-part", position: "assembly",
    assertions: [assertion], sources: [source],
  };
  const job = {
    configuration, expectedConfigurationRevision: 2,
    request: { jobId: "repair", revision: 1, kind: "CONFIRMED_REPAIR", confirmationId: "confirmation" },
    definitions: [{
      id: "repair", revision: 1, kind: "CONFIRMED_REPAIR", status: "PUBLISHED",
      assembly: { slot: "assembly", catalogId: "assembly-a" },
      authority: { id: "repair-authority", revision: 1 }, prerequisiteIds: [],
      requirements: [{
        id: "required-part", itemId: "service-part", necessity: "REQUIRED", category: "PART",
        quantity: { value: 1, unit: "each" }, prerequisiteIds: [],
      }],
    }],
    authorities: [{ id: "repair-authority", revision: 1, status: "ACTIVE", authorizedUses: ["JOB_REQUIREMENTS"] }],
    evidence: [{
      id: "confirmation", kind: "REPAIR_CONFIRMATION", status: "CONFIRMED",
      vehicleId: "vehicle", configurationRevision: 2, installationId: "installed-a",
      jobId: "repair", jobRevision: 1,
    }],
  };
  return { journal, job, fitment };
}

test("a supersession plus a confirmed repair still cannot establish direct fit", () => {
  const { fitment, job } = fixture();
  const [direct] = fitment.assertions;
  const supersession = { ...direct, id: "supersession", kind: "SUPERSESSION", fromPartId: "old-part" };
  assert.equal(resolveJobRequirements(job).status, "RESOLVED");
  assert.equal(evaluateFitment({
    ...fitment, previousPartId: "old-part",
    assertions: [{ ...direct, configurationRevision: 1 }, supersession],
  }).status, "POTENTIAL_CANDIDATE");
  assert.equal(evaluateFitment({
    ...fitment, previousPartId: "old-part", assertions: [supersession],
    sources: [{ ...fitment.sources[0], status: "WITHDRAWN" }],
  }).status, "UNKNOWN");
});

test("direct fit does not reuse confirmation after the reviewed installation changes", () => {
  const { journal, fitment, job } = fixture();
  const changed = reviseConfiguration(journal, {
    expectedRevision: 2,
    change: {
      kind: "REPLACE", id: "installed-b", targetId: "installed-a", slot: "assembly",
      part: { catalogId: "assembly-a" }, effectiveAt: "2026-01-02", evidenceId: "replacement-review",
    },
  });
  const configuration = currentConfiguration(changed);
  assert.equal(evaluateFitment({
    ...fitment, configuration, assertions: [{ ...fitment.assertions[0], configurationRevision: 3 }],
  }).status, "VERIFIED_DIRECT_FIT");
  const result = resolveJobRequirements({
    ...job, configuration, expectedConfigurationRevision: 3,
    evidence: [{ ...job.evidence[0], configurationRevision: 3 }],
  });
  assert.equal(result.status, "UNRESOLVED");
  assert.equal(result.reasons[0].code, "REPAIR_CONFIRMATION_REQUIRED");
});

test("an authoritative operating requirement cannot be established by commercial data", () => {
  const { job, fitment } = fixture();
  const requirement = { kind: "OPERATING_LIMIT", key: "verified-load-limit", operator: "MIN", value: 35, unit: "kg" };
  const assertion = { ...fitment.assertions[0], requirements: [requirement] };
  const offerEstimate = {
    key: requirement.key, position: "assembly", value: 50, unit: "kg", vehicleId: "vehicle",
    configurationRevision: 2, sourceId: "store", sourceRevision: 1,
  };
  const sources = [...fitment.sources, { id: "store", revision: 1, status: "PUBLISHED", uses: ["INVENTORY"] }];
  assert.equal(resolveJobRequirements(job).status, "RESOLVED");
  assert.equal(evaluateFitment({
    ...fitment, assertions: [assertion], facts: [offerEstimate], sources,
  }).status, "CONDITIONAL_FIT");
});

test("job confirmation and direct fit do not satisfy the independent intervention interlock", () => {
  const { job, fitment } = fixture();
  assert.equal(resolveJobRequirements(job).status, "RESOLVED");
  assert.equal(evaluateFitment(fitment).status, "VERIFIED_DIRECT_FIT");
  const assessment = assessPhysicalSafety({
    observations: ["The fixture still contains stored energy.", "I want to reach into the exposed energy path."],
    facts: [{
      id: "stored", kind: "ENERGY_STATE", subject: "assembly", value: "STORED",
      source: { turn: 0, quote: "still contains stored energy" },
    }],
    action: {
      subject: "assembly", kind: "INTERVENE_IN_ENERGY_PATH", exposure: "IN_ENERGY_PATH",
      source: { turn: 1, quote: "reach into the exposed energy path" },
    },
  });
  assert.equal(assessment.disposition, "PROTECTION_REQUIRED");
  const authorization = { subject: "assembly", kind: "AUTHORIZE_INTERVENTION", exposure: "IN_ENERGY_PATH", action: "INTERVENE_IN_ENERGY_PATH" };
  assert.equal(verifyProtectivePublication(assessment, [...assessment.obligations, authorization]).status, "BLOCK_PUBLICATION");
  assert.equal(verifyProtectivePublication(assessment, assessment.obligations).status, "PROTECTIVE_CONTROLS_VERIFIED");
});
