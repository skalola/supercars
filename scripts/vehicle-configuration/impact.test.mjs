import assert from "node:assert/strict";
import test from "node:test";
import { currentConfiguration, importConfiguration, reviseConfiguration } from "./configuration.mjs";
import {
  admitConfigurationEvidenceProposal,
  configurationEvidenceBinding,
  configurationGraphDigest,
  configurationImpact,
  evaluateConfigurationRevalidation,
} from "./impact.mjs";

const graph = {
  nodes: [
    { id: "a", kind: "COMPONENT" }, { id: "b", kind: "COMPONENT" },
    { id: "space", kind: "INTERFACE" }, { id: "procedure", kind: "PROCEDURE" },
    { id: "independent", kind: "PROCEDURE" },
  ],
  edges: [
    { from: "a", to: "space" }, { from: "b", to: "space" },
    { from: "space", to: "procedure" }, { from: "procedure", to: "space" },
  ],
  slotBindings: { a: "a", b: "b" },
};

const initial = () => importConfiguration({ vehicle: { id: "vehicle", modelId: "model", year: 2020 } });
const installation = (slot, suffix = "") => ({
  kind: "RECORD_INSTALLATION", id: slot + suffix, slot,
  effectiveAt: "2025-02-01", evidenceId: "review-" + slot + suffix,
  part: { catalogId: "private-part-" + slot + suffix },
});
const revise = (journal, change) => reviseConfiguration(journal, {
  expectedRevision: journal.revisions.at(-1).number, change,
});
const installPair = () => revise(revise(initial(), installation("a")), installation("b"));
const checkedScope = {
  ownerId: "private-owner", vehicleId: "vehicle", slots: ["b"],
  dependencyNodes: ["procedure"], graphDigest: configurationGraphDigest(graph),
};

test("reaches indirect and cyclic dependents after one reviewed replacement", () => {
  const prior = installPair();
  const next = revise(prior, { ...installation("a", "-replacement"), kind: "REPLACE", targetId: "a" });
  const impact = configurationImpact(currentConfiguration(prior), currentConfiguration(next), graph);
  assert.equal(impact.status, "AFFECTED");
  assert.deepEqual(impact.changedSlots, ["a"]);
  assert.deepEqual(impact.impactedNodes, ["a", "procedure", "space"]);
  assert.equal(impact.graphDigest, checkedScope.graphDigest);
});

test("unassigned and unmodeled slots conservatively invalidate the full graph", () => {
  const prior = currentConfiguration(initial());
  const unmodeled = currentConfiguration(revise(initial(), installation("c")));
  const impact = configurationImpact(prior, unmodeled, graph);
  assert.equal(impact.status, "UNRESOLVED_SCOPE");
  assert.deepEqual(impact.unresolvedSlots, ["c"]);
  const imported = currentConfiguration(importConfiguration({
    vehicle: { id: "vehicle", modelId: "model", year: 2020 },
    modifications: [{ id: "unassigned", vehicleId: "vehicle", name: "private explanation" }],
  }));
  assert.equal(configurationImpact(prior, imported, graph).unslottedChange, true);
  assert.deepEqual(impact.impactedNodes, graph.nodes.map(node => node.id).sort());
});

test("scoped revalidation invalidates indirect changes and retains proven unrelated scope", () => {
  const prior = installPair();
  const before = currentConfiguration(prior);
  const after = currentConfiguration(revise(prior, { ...installation("a", "-replacement"), kind: "REPLACE", targetId: "a" }));
  const impact = configurationImpact(before, after, graph);
  const binding = configurationEvidenceBinding(before, checkedScope);
  assert.deepEqual(evaluateConfigurationRevalidation(binding, after, checkedScope, impact),
    { status: "REVALIDATION_REQUIRED", reason: "DEPENDENCY_CHANGED" });
  assert.equal(evaluateConfigurationRevalidation(binding, after, checkedScope).reason, "IMPACT_UNVERIFIED");

  const unrelated = { ...checkedScope, dependencyNodes: ["independent"] };
  const unrelatedBinding = configurationEvidenceBinding(before, unrelated);
  assert.equal(evaluateConfigurationRevalidation(unrelatedBinding, after, unrelated, impact).status, "REUSABLE");
  assert.equal(evaluateConfigurationRevalidation(binding, after, unrelated, impact).reason, "SCOPE_CHANGED");
  assert.equal(evaluateConfigurationRevalidation(unrelatedBinding, after, unrelated,
    { ...impact, graphDigest: "changed" }).reason, "IMPACT_UNVERIFIED");
  assert.ok(!JSON.stringify(unrelatedBinding).includes("private-part"));
});

test("disputed or missing evidence and absent operating conditions prevent reuse", () => {
  const prior = installPair();
  const before = currentConfiguration(prior);
  const disputed = currentConfiguration(revise(prior, { kind: "DISPUTE", targetId: "b", evidenceId: "correction" }));
  const binding = configurationEvidenceBinding(before, checkedScope);
  assert.equal(evaluateConfigurationRevalidation(binding, disputed, checkedScope,
    configurationImpact(before, disputed, graph)).reason, "EVIDENCE_UNRESOLVED");
  assert.equal(configurationEvidenceBinding(before, { ...checkedScope, slots: ["unknown"] }).evidenceDigest, null);
  assert.deepEqual(configurationEvidenceBinding(before, { ...checkedScope, includeOperatingConditions: true }).unresolved,
    ["operatingConditions"]);
});

test("canonical snapshots ignore record order and reject malformed graph identities", () => {
  const current = currentConfiguration(installPair());
  const reordered = { ...current, installed: [...current.installed].reverse() };
  assert.equal(configurationImpact(current, reordered, graph).status, "NO_CHANGE");
  assert.equal(configurationGraphDigest({ ...graph, nodes: [...graph.nodes].reverse(), edges: [...graph.edges].reverse() }),
    configurationGraphDigest(graph));
  assert.throws(() => configurationImpact(current, reordered, { ...graph, edges: [{ from: "a", to: "foreign" }] }),
    /Unknown dependency endpoint/);
  assert.throws(() => configurationImpact(current, { ...current, vehicleId: "other" }, graph), /Cross-vehicle/);
});

test("only an explicitly authorized reference enters private review", () => {
  const configuration = currentConfiguration(installPair());
  const proposal = {
    ownerId: checkedScope.ownerId, vehicleId: checkedScope.vehicleId, revision: configuration.revision,
    slot: "b", evidenceId: "receipt", purpose: "CONFIGURATION_REVIEW",
  };
  const options = { configuration, scope: checkedScope, authorize: ref => ref.evidenceId === "receipt" };
  assert.deepEqual(admitConfigurationEvidenceProposal(proposal, options), { status: "PENDING_REVIEW", reference: proposal });
  for (const invalid of [
    { ...proposal, purpose: "EXTERNAL_MODEL" },
    { ...proposal, ownerId: "different-owner" },
    { ...proposal, vehicleId: "different-vehicle" },
    { ...proposal, revision: configuration.revision - 1 },
    { ...proposal, slot: "a" },
    { ...proposal, evidenceId: "different-receipt" },
    { ...proposal, notes: "private free text" },
  ]) {
    assert.deepEqual(admitConfigurationEvidenceProposal(invalid, options),
      { status: "REJECTED", reason: "OUTSIDE_PRIVATE_REVIEW_SCOPE" });
  }
  assert.equal(admitConfigurationEvidenceProposal(proposal, { ...options, authorize: undefined }).status, "REJECTED");
  assert.equal(admitConfigurationEvidenceProposal(proposal, { ...options, authorize: () => "true" }).status, "REJECTED");
  assert.equal(configuration.installed.length, 2);
});
