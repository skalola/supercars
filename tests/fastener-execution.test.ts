import assert from "node:assert/strict";
import test from "node:test";
import { verifyFastenerExecution, type FastenerExecutionRecord } from "../modules/mechanic-intelligence/domain/fastener-execution";
import type { FastenerSpecification } from "../modules/mechanic-intelligence/domain/verified-fastener-specification";

const context = {use: "NONCOMMERCIAL_EVALUATION"} as const;
const identity = {
  componentId: "synthetic-cover", componentPosition: "fixture-left", fastenerId: "fixture-bolt",
  installedPartId: "fixture-cover", configuration: "FACTORY", fastenerCondition: "NEW",
} as const;
const source = {id: "fixture-manual", revision: "r2", state: "PUBLISHED", grants: [context]} as const;
const assertion: FastenerSpecification = {
  id: "fixture-assertion", state: "PUBLISHED", independentlyVerified: true, grants: [context],
  source: {id: source.id, revision: source.revision, locator: "Synthetic table", evidenceSha256: "a".repeat(64)},
  applicability: {...identity, makeId: "fixture-make", modelId: "fixture-model", years: {first: 2021, last: 2021}},
  tightening: {
    lubrication: "SPECIFIED_LUBRICANT", lubricant: "fixture-compound", singleUse: true, sequence: ["a", "b"],
    stages: [{kind: "TORQUE", unit: "N·m", value: 41}, {kind: "ANGLE", unit: "deg", value: 52},
      {kind: "ANGLE", unit: "deg", value: 52}],
  },
};
const selection = {
  context, sources: [source], assertions: [assertion],
  question: {
    vehicle: {revision: 3, makeId: "fixture-make", modelId: "fixture-model", year: 2021},
    installed: {...identity, verified: true, vehicleRevision: 3},
  },
};
const record: FastenerExecutionRecord = {
  ...identity, vehicleRevision: 3, lubrication: "SPECIFIED_LUBRICANT", lubricant: "fixture-compound",
  stages: assertion.tightening.stages.flatMap((stage, index) =>
    ["a", "b"].map(position => ({...stage, position, stage: index + 1}))),
};
const verify = (change: Partial<FastenerExecutionRecord> = {}) => verifyFastenerExecution(selection, {...record, ...change});

test("verifies all recorded positions and stages and returns the selected source revision", () => {
  const result = verify();
  assert.equal(result.status, "VERIFIED");
  assert.deepEqual(result.stages, record.stages);
  assert.deepEqual(result.evidence, [{...assertion.source, assertionId: assertion.id}]);
});

test("withholds incomplete angle work and rejects skipped or reordered stages, even with identical angles", () => {
  const incomplete = verify({stages: record.stages.slice(0, -2)});
  assert.equal(incomplete.status, "INCOMPLETE");
  assert.deepEqual(incomplete.missing, record.stages.slice(-2));
  for (const stages of [
    [record.stages[1], record.stages[0], ...record.stages.slice(2)],
    [...record.stages.slice(0, 2), ...record.stages.slice(4), ...record.stages.slice(2, 4)],
    [...record.stages.slice(0, 2), ...record.stages.slice(4)],
  ]) {
    assert.match(JSON.stringify(verify({stages})), /STAGE_ORDER_MISMATCH/);
  }
  assert.match(JSON.stringify(verify({stages: [...record.stages, record.stages.at(-1)!]})), /EXTRA_STAGE/);
});

test("checks canonical unit, value, application condition and single-use condition", () => {
  const alter = (index: number, change: Partial<FastenerExecutionRecord["stages"][number]>) =>
    record.stages.map((stage, at) => at === index ? {...stage, ...change} : stage);
  for (const [change, reason] of [
    [{stages: alter(0, {unit: "lbf·ft"})}, "UNIT_MISMATCH"],
    [{stages: alter(2, {unit: "rad"})}, "UNIT_MISMATCH"],
    [{stages: alter(4, {value: 51.99})}, "VALUE_MISMATCH"],
    [{lubrication: "DRY", lubricant: undefined}, "CONDITION_MISMATCH"],
    [{lubricant: "other-compound"}, "CONDITION_MISMATCH"],
    [{fastenerCondition: "REUSED"}, "SINGLE_USE_CONFLICT"],
    [{vehicleRevision: 2}, "INSTALLATION_MISMATCH"],
    [{componentPosition: "fixture-right"}, "INSTALLATION_MISMATCH"],
    [{installedPartId: "different-cover"}, "INSTALLATION_MISMATCH"],
  ] as const) {
    assert.match(JSON.stringify(verify(change)), new RegExp(reason));
  }
  assert.match(JSON.stringify(verifyFastenerExecution(selection, {...record, fastenerCondition: undefined})), /INVALID_RECORD/);
});

test("requires fresh applicable specification selection before inspecting the record", () => {
  for (const input of [
    {...selection, sources: [{...source, state: "WITHDRAWN" as const}]},
    {...selection, context: {use: "COMMERCIAL_API" as const}},
    {...selection, question: {...selection.question, installed: {...selection.question.installed, verified: false}}},
    {...selection, assertions: [assertion, {...assertion, id: "conflict", tightening: {...assertion.tightening, sequence: ["b", "a"]}}]},
  ]) {
    assert.equal(verifyFastenerExecution(input, record).status, "SPECIFICATION_UNAVAILABLE");
  }
});
