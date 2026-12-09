import assert from "node:assert/strict";
import { createHash } from "node:crypto";

const hasId = value => typeof value === "string" && value.trim().length > 0;
const validRevision = value => Number.isSafeInteger(value) && value > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const sortById = (a, b) => compare(a.id, b.id);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  }
  return value ?? null;
}

const serialize = value => JSON.stringify(canonical(value));
const digest = value => createHash("sha256").update(serialize(value)).digest("hex");
const uniqueIds = values => Array.isArray(values) && values.every(hasId) && new Set(values).size === values.length;
const sortByValue = (a, b) => compare(serialize(a), serialize(b));

function installedRecord(record) {
  return {
    ...record,
    evidence: [...record.evidence].sort(sortByValue),
  };
}

function installations(configuration) {
  assert.ok(hasId(configuration?.vehicleId) && validRevision(configuration.revision), "Invalid configuration identity");
  assert.ok(Array.isArray(configuration.installed), "Missing installed state");
  const records = new Map();
  for (const record of configuration.installed) {
    assert.ok(hasId(record?.id) && !records.has(record.id), "Missing or duplicate installation identity");
    assert.ok(record.slot === null || hasId(record.slot), "Invalid installation slot");
    assert.ok(Array.isArray(record.evidence), "Missing installation provenance");
    records.set(record.id, installedRecord(record));
  }
  return records;
}

function dependencyGraph({ nodes, edges, slotBindings, sectionBindings = {} }) {
  assert.ok(Array.isArray(nodes) && Array.isArray(edges), "Missing dependency graph");
  const downstream = new Map();
  for (const node of nodes) {
    assert.ok(hasId(node?.id) && hasId(node.kind) && !downstream.has(node.id), "Invalid dependency node");
    downstream.set(node.id, []);
  }
  for (const { from, to } of edges) {
    assert.ok(downstream.has(from) && downstream.has(to), "Unknown dependency endpoint");
    downstream.get(from).push(to);
  }
  assert.ok(slotBindings && typeof slotBindings === "object" && !Array.isArray(slotBindings), "Missing slot bindings");
  for (const [key, node] of [...Object.entries(slotBindings), ...Object.entries(sectionBindings)]) {
    assert.ok(hasId(key) && downstream.has(node), "Unknown dependency binding");
  }
  return downstream;
}

function graphCommitment(graph) {
  return digest({
    nodes: [...graph.nodes].sort(sortById),
    edges: [...graph.edges].sort(sortByValue),
    slotBindings: graph.slotBindings,
    sectionBindings: graph.sectionBindings ?? {},
  });
}

export function configurationGraphDigest(graph) {
  dependencyGraph(graph);
  return graphCommitment(graph);
}

/** Edges run from a prerequisite to a dependent. Unmapped changes have unresolved scope. */
export function configurationImpact(before, after, graph) {
  const previous = installations(before);
  const current = installations(after);
  assert.equal(before.vehicleId, after.vehicleId, "Cross-vehicle impact comparison");
  assert.ok(after.revision >= before.revision, "Configuration revision moved backwards");
  const downstream = dependencyGraph(graph);
  const changedSlots = new Set();
  const changedSections = [];
  let unslottedChange = false;
  for (const id of new Set([...previous.keys(), ...current.keys()])) {
    const prior = previous.get(id);
    const next = current.get(id);
    if (serialize(prior) === serialize(next)) continue;
    for (const record of [prior, next]) {
      if (record?.slot) changedSlots.add(record.slot);
      if (record && !record.slot) unslottedChange = true;
    }
  }
  for (const section of ["factory", "operatingConditions", "serviceHistory"]) {
    const prior = section === "serviceHistory" ? [...before[section]].sort(sortById) : before[section];
    const next = section === "serviceHistory" ? [...after[section]].sort(sortById) : after[section];
    if (serialize(prior) !== serialize(next)) changedSections.push(section);
  }
  const unresolvedSlots = [...changedSlots].filter(slot => !Object.hasOwn(graph.slotBindings, slot)).sort();
  const sections = graph.sectionBindings ?? {};
  const unresolvedSections = changedSections.filter(section => !Object.hasOwn(sections, section));
  const hasUnresolvedScope = unslottedChange || unresolvedSlots.length > 0 || unresolvedSections.length > 0;
  const queue = hasUnresolvedScope ? [...downstream.keys()] : [
    ...[...changedSlots].map(slot => graph.slotBindings[slot]),
    ...changedSections.map(section => sections[section]),
  ];
  const impacted = new Set(queue);
  for (let index = 0; index < queue.length; index++) {
    for (const dependent of downstream.get(queue[index])) {
      if (impacted.has(dependent)) continue;
      impacted.add(dependent);
      queue.push(dependent);
    }
  }
  return {
    vehicleId: after.vehicleId,
    graphDigest: graphCommitment(graph),
    graphNodes: [...downstream.keys()].sort(),
    fromRevision: before.revision,
    revision: after.revision,
    status: hasUnresolvedScope ? "UNRESOLVED_SCOPE" : impacted.size ? "AFFECTED" : "NO_CHANGE",
    changedSlots: [...changedSlots].sort(),
    changedSections,
    unslottedChange,
    unresolvedSlots,
    unresolvedSections,
    impactedNodes: [...impacted].sort(),
  };
}

/** A scoped digest for an independently verified finding. The caller supplies trusted scope. */
export function configurationEvidenceBinding(configuration, scope) {
  const installed = installations(configuration);
  assert.ok(hasId(scope.ownerId) && scope.vehicleId === configuration.vehicleId, "Invalid private vehicle scope");
  assert.ok(uniqueIds(scope.slots) && scope.slots.length, "Missing or duplicate verification slots");
  const dependencyNodes = scope.dependencyNodes ?? [];
  assert.ok(uniqueIds(dependencyNodes), "Invalid verification dependency nodes");
  const slots = [...scope.slots].sort();
  const records = [...installed.values()];
  const selected = [];
  const unresolved = [];
  for (const slot of slots) {
    const matches = records.filter(record => record.slot === slot);
    if (matches.length !== 1 || matches[0].status !== "REVIEWED" || matches[0].unresolvedAttributes?.length || !matches[0].evidence.length ||
        matches[0].evidence.some(entry => !hasId(entry?.type) || !hasId(entry.id))) {
      unresolved.push(slot);
      continue;
    }
    selected.push(matches[0]);
  }
  const includeOperatingConditions = scope.includeOperatingConditions === true;
  if (includeOperatingConditions && configuration.operatingConditions == null) unresolved.push("operatingConditions");
  const scopeIdentity = {
    ownerId: scope.ownerId, vehicleId: scope.vehicleId, slots, includeOperatingConditions,
    dependencyNodes: [...dependencyNodes].sort(), graphDigest: scope.graphDigest ?? null,
  };
  return {
    revision: configuration.revision,
    scopeDigest: digest(scopeIdentity),
    evidenceDigest: unresolved.length ? null : digest({
      selected,
      ...(includeOperatingConditions && { operatingConditions: configuration.operatingConditions }),
    }),
    unresolved,
  };
}

/** Cross-revision use requires impact from the matching Vehicle/old/new revision, supplied by the caller. */
export function evaluateConfigurationRevalidation(binding, configuration, scope, impact) {
  const current = configurationEvidenceBinding(configuration, scope);
  if (binding?.scopeDigest !== current.scopeDigest) return { status: "REVALIDATION_REQUIRED", reason: "SCOPE_CHANGED" };
  if (!validRevision(binding.revision) || binding.revision > current.revision) {
    return { status: "REVALIDATION_REQUIRED", reason: "REVISION_UNVERIFIED" };
  }
  if (!binding.evidenceDigest || !current.evidenceDigest) return { status: "REVALIDATION_REQUIRED", reason: "EVIDENCE_UNRESOLVED" };
  if (binding.evidenceDigest !== current.evidenceDigest) return { status: "REVALIDATION_REQUIRED", reason: "EVIDENCE_CHANGED" };
  if (binding.revision === current.revision) return { status: "REUSABLE", reason: "SCOPED_EVIDENCE_CURRENT" };
  const hasImpact = /^[a-f0-9]{64}$/.test(scope.graphDigest ?? "") && impact?.graphDigest === scope.graphDigest &&
    impact?.vehicleId === configuration.vehicleId && impact.fromRevision === binding.revision &&
    impact.revision === current.revision && ["NO_CHANGE", "AFFECTED"].includes(impact.status) &&
    uniqueIds(impact.graphNodes) && (scope.dependencyNodes ?? []).every(node => impact.graphNodes.includes(node));
  if (!hasImpact) return { status: "REVALIDATION_REQUIRED", reason: "IMPACT_UNVERIFIED" };
  if (impact.status === "AFFECTED" &&
      (!Array.isArray(scope.dependencyNodes) || !scope.dependencyNodes.length ||
        !Array.isArray(impact.impactedNodes) || impact.impactedNodes.some(node => scope.dependencyNodes.includes(node)))) {
    return { status: "REVALIDATION_REQUIRED", reason: "DEPENDENCY_CHANGED" };
  }
  return { status: "REUSABLE", reason: "SCOPED_EVIDENCE_UNAFFECTED" };
}

/** Project reference-only private-review proposals after explicit caller authorization. */
export function admitConfigurationEvidenceProposal(proposal, { configuration, scope, authorize }) {
  const rejected = { status: "REJECTED", reason: "OUTSIDE_PRIVATE_REVIEW_SCOPE" };
  const fields = ["ownerId", "vehicleId", "revision", "slot", "evidenceId", "purpose"];
  if (!proposal || Object.keys(proposal).length !== fields.length || fields.some(key => !Object.hasOwn(proposal, key)) ||
      proposal.purpose !== "CONFIGURATION_REVIEW" || !hasId(proposal.evidenceId) || !hasId(proposal.slot) ||
      !hasId(scope?.ownerId) || proposal.ownerId !== scope.ownerId ||
      proposal.vehicleId !== scope.vehicleId || proposal.vehicleId !== configuration?.vehicleId ||
      !validRevision(proposal.revision) || proposal.revision !== configuration.revision ||
      !Array.isArray(scope.slots) || !scope.slots.includes(proposal.slot) ||
      typeof authorize !== "function") return rejected;
  const reference = Object.freeze(Object.fromEntries(fields.map(key => [key, proposal[key]])));
  if (authorize(reference) !== true) return rejected;
  return { status: "PENDING_REVIEW", reference };
}
