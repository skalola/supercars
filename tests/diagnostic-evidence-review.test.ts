import assert from "node:assert/strict";
import test from "node:test";
import { reviewDiagnosticEvidence, type DiagnosticReviewObservation, type DiagnosticReviewCheck } from "../modules/mechanic-intelligence/domain/diagnostic-evidence-review";
import { recordInvestigationReport } from "../modules/mechanic-intelligence/domain/investigation-state";

const condition = {load: "loaded"};
const controlled = {component: "channel-under-test", channel: "response", conditions: condition};
const check = {...controlled, id: "response", prompt: "Compare the measured response under the original load."};
const hypotheses = [
  {id: "upstream", predictions: [{checkId: check.id, outcome: "low"}]},
  {id: "downstream", predictions: [{checkId: check.id, outcome: "normal"}]},
];
const reports = [
  "Independent trace A shows low response.", "Independent trace B shows normal response.",
  "Correction: independent trace B shows normal response.",
].map((text, i) => recordInvestigationReport(text, i + 1));
const state = {safety: "UNDETERMINED" as const, reports};
const source = (index: number) => ({ordinal: reports[index].ordinal, start: 0, end: reports[index].text.length - 1, quote: reports[index].text.slice(0, -1)});
const reading = (index: number, changes: Partial<DiagnosticReviewObservation> = {}): DiagnosticReviewObservation =>
  ({...controlled, id: "trace" + index, event: "run_one", outcome: index === 0 ? "low" : "normal",
    provenance: "VERIFIED_TEST", source: source(index), ...changes});
const review = (observations: DiagnosticReviewObservation[], checks: DiagnosticReviewCheck[] = [check]) =>
  reviewDiagnosticEvidence({state, hypotheses, observations, checks});

test("matched outcomes distinguish competing hypotheses across independent systems", () => {
  const systems: readonly [string, string, DiagnosticReviewCheck["conditions"]][] = [
    ["left-caliper", "residual-pressure", {temperature: "warm"}],
    ["fuel-rail", "delivered-pressure", {load: "steady"}],
    ["blend-door", "direct-travel", {command: "full-open"}],
  ];
  for (const [component, channel, conditions] of systems) {
    const scope = {component, channel, conditions};
    const input = {state, hypotheses, checks: [{...check, ...scope}]};
    const proposed = reviewDiagnosticEvidence({...input, observations: [reading(0, {...scope, provenance: "REPORTED"})]});
    assert.equal(proposed.status, "REVIEWED");
    assert.deepEqual(proposed.activeIds, ["upstream", "downstream"]);
    assert.equal(proposed.nextCheck?.mode, "DISTINGUISH");
    const verified = reviewDiagnosticEvidence({...input, observations: [reading(0, scope)]});
    assert.equal(verified.status, "REVIEWED");
    assert.deepEqual(verified.activeIds, ["upstream"]);
    assert.deepEqual(verified.candidates.map(candidate => candidate.status), ["SUPPORTED", "CONTRADICTED"]);
  }
});

test("same-event contradictions quarantine both outcomes, while different events remain mixed evidence", t => {
  const conflicting = review([reading(0), reading(1, {provenance: "REPORTED"})]);
  assert.equal(conflicting.status, "CONFLICTING_EVIDENCE");
  assert.deepEqual(conflicting.candidates.map(candidate => candidate.status), ["UNTESTED", "UNTESTED"]);
  assert.equal(conflicting.nextCheck?.mode, "RECONCILE");
  assert.deepEqual(conflicting.nextCheck?.contradictions, ["trace0", "trace1"]);
  const mixed = review([reading(0), reading(1, {event: "run_two"})]);
  assert.equal(mixed.status, "REVIEWED");
  assert.deepEqual(mixed.candidates.map(candidate => candidate.status), ["MIXED", "MIXED"]);
  assert.equal(mixed.nextCheck?.mode, "RETEST");
  const cold = review([reading(0), reading(1, {conditions: {load: "unloaded"}})]);
  assert.equal(cold.status, "REVIEWED");
  assert.deepEqual(cold.activeIds, ["upstream"]);
  t.diagnostic(JSON.stringify({conflicting, mixed}));
});

test("corrections need a cited later scope and equivalent review, and forged spans are rejected", () => {
  const result = review([reading(0), reading(2, {supersedes: "trace0"})]);
  assert.equal(result.status, "REVIEWED");
  assert.deepEqual(result.superseded, ["trace0"]);
  assert.deepEqual(result.activeIds, ["downstream"]);
  for (const changed of [
    reading(1, {supersedes: "trace0"}), reading(2, {supersedes: "trace0", component: "other"}),
    reading(2, {supersedes: "trace0", provenance: "REPORTED"}),
    reading(1, {source: {...source(1), quote: "invented observation"}}),
  ]) {
    const rejected = review([reading(0), changed]);
    assert.equal(rejected.status, "REVIEWED");
    assert.equal(rejected.rejected.length, 1);
    assert.deepEqual(rejected.activeIds, ["upstream"]);
  }
});

test("a prerequisite must be verified in the same event before it qualifies a diagnostic result", () => {
  const setup = {...controlled, id: "setup", channel: "supply", prompt: "Confirm loaded supply at the component."};
  const dependent = {...check, prerequisites: [{checkId: setup.id, outcome: "normal"}]};
  const gated = review([reading(0)], [setup, dependent]);
  assert.equal(gated.status, "REVIEWED");
  assert.equal(gated.nextCheck?.mode, "PREREQUISITES");
  const setupProof = reading(1, {channel: "supply"});
  const otherEvent = review([reading(0), {...setupProof, event: "run_two"}], [setup, dependent]);
  assert.equal(otherEvent.status, "REVIEWED");
  assert.deepEqual(otherEvent.activeIds, ["upstream", "downstream"]);
  const matched = review([reading(0), setupProof], [setup, dependent]);
  assert.equal(matched.status, "REVIEWED");
  assert.deepEqual(matched.activeIds, ["upstream"]);
});

test("chooses the ready check that separates most candidate pairs and respects the safety gate", () => {
  const more = [...hypotheses, {id: "third", predictions: [{checkId: "isolation", outcome: "isolated"}]}].map((hypothesis, index) => ({
    ...hypothesis, predictions: [...hypothesis.predictions, ...(index < 2 ? [{checkId: "isolation", outcome: index ? "high" : "low"}] : [])],
  }));
  const isolation = {...check, id: "isolation", prompt: "Compare both sides of the isolated test path."};
  const input = {state, hypotheses: more, checks: [check, isolation], observations: []};
  const result = reviewDiagnosticEvidence(input);
  assert.equal(result.status, "REVIEWED");
  assert.equal(result.nextCheck?.checkId, "isolation");
  assert.equal(result.nextCheck?.separatingPairs, 3);
  assert.deepEqual(reviewDiagnosticEvidence({...input, state: {...state, safety: "IMMEDIATE"}}), {status: "SAFETY_FIRST"});
  assert.deepEqual(reviewDiagnosticEvidence({...input, checks: [
    {...check, prerequisites: [{checkId: isolation.id, outcome: "normal"}]},
    {...isolation, prerequisites: [{checkId: check.id, outcome: "normal"}]},
  ]}), {status: "INVALID_INPUT"});
});

test("reviewing an active investigation requires its original vehicle and current revision", async () => {
  const { advanceDiagnosticInvestigation, reviewInvestigationTests } = await import("../modules/mechanic-intelligence/domain/diagnostic-investigation");
  const vehicle = { vin: "JH4DC53883C000001", year: 2003, makeSlug: "acura", modelSlug: "rsx" };
  const investigation = advanceDiagnosticInvestigation(reports[0].text, vehicle);
  const records = { vehicle, configurationRevision: 4, hypotheses, checks: [check], observations: [reading(0)] };
  const reviewed = reviewInvestigationTests(investigation, records, 4);
  assert.equal(reviewed.status, "REVIEWED");
  assert.deepEqual(reviewed.activeIds, ["upstream"]);
  assert.equal(reviewInvestigationTests(investigation, records, 5).status, "CONFIGURATION_UNCONFIRMED");
  assert.equal(reviewInvestigationTests(investigation, { ...records, vehicle: { ...vehicle, vin: "other" } }, 4).status,
    "CONFIGURATION_UNCONFIRMED");
});
