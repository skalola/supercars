import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createMechanicReviewPacket, createMechanicSignoffTemplate, mergeMechanicSignoff } from "@/modules/benchmarking/domain/mechanic-review-packet";
import { mechanicTrainingManifestSchema } from "@/modules/benchmarking/domain/mechanic-training";
import { assessMechanicTrainingEdition } from "@/modules/benchmarking/domain/mechanic-training-readiness";

const labeled = mechanicTrainingManifestSchema.parse(JSON.parse(readFileSync("examples/mechanic-training/synthetic.json", "utf8")));
const draft = {
  ...labeled,
  cases: labeled.cases.map(({ id, caseReference, caseSourceId, split, input, review }) =>
    ({ id, caseReference, caseSourceId, split, input, author: review.author })),
};
const draftFile = JSON.stringify(draft);
const template = createMechanicSignoffTemplate(draftFile);
const signoff = {
  ...template,
  reviewer: "Independent fixture reviewer",
  reference: "fixture-review-001",
  decisions: labeled.cases.map(({ id, expected }) => ({ caseId: id, expected })),
};

test("the review packet exposes only inputs and source identifiers with no answers, splits, or author names", () => {
  const packet = createMechanicReviewPacket(draftFile);
  assert.equal(packet.cases.length, labeled.cases.length);
  assert.deepEqual(Object.keys(packet.cases[0]).sort(), ["caseSourceId", "id", "input"]);
  assert.deepEqual(Object.keys(packet.sources[0]).sort(), ["id", "license", "revision"]);
  assert.equal(template.draftSha256, packet.draftSha256);
  assert.ok(template.decisions.every(({ expected }) => expected === null));
});

test("a complete independent sign-off creates an edition accepted by the training lab without changing splits", () => {
  const edition = mergeMechanicSignoff(draftFile, JSON.stringify(signoff));
  assert.equal(edition.mode, "SYNTHETIC");
  assert.deepEqual(edition.cases.map(({ id, split, expected }) => ({ id, split, expected })),
    labeled.cases.map(({ id, split, expected }) => ({ id, split, expected })));
  assert.ok(edition.cases.every(({ review }) => review.reviewer === signoff.reviewer && review.reference === signoff.reference));
});

test("evaluation-only editions can use evaluation rights and reject training cases", () => {
  // Simulate reviewed intake with fixture data and placeholder rights records.
  const evaluationDraft = {
    ...draft,
    mode: "REVIEWED",
    purpose: "EVALUATION_ONLY",
    sources: draft.sources.map((source) => ({
      ...source, kind: "LICENSED", allowedUses: ["EVALUATION"],
    })),
    cases: draft.cases.filter(({ split }) => split === "evaluation"),
  };
  const raw = JSON.stringify(evaluationDraft);
  const packet = createMechanicReviewPacket(raw);
  const edition = mergeMechanicSignoff(raw, JSON.stringify({
    ...signoff,
    draftSha256: packet.draftSha256,
    decisions: signoff.decisions.filter(({ caseId }) => packet.cases.some(({ id }) => id === caseId)),
  }));
  assert.equal(edition.purpose, "EVALUATION_ONLY");
  const report = assessMechanicTrainingEdition(edition, packet.draftSha256);
  assert.equal(report.status, "EVALUATION_ONLY");
  assert.equal(report.training.cases, 0);
  assert.equal(report.evaluation.cases, evaluationDraft.cases.length);

  assert.throws(() => createMechanicReviewPacket(JSON.stringify({
    ...evaluationDraft,
    sources: evaluationDraft.sources.map((source) => ({ ...source, allowedUses: ["TRAINING", "EVALUATION"] })),
    cases: draft.cases,
  })), /exclusively evaluation/);
  assert.throws(() => createMechanicReviewPacket(JSON.stringify({
    ...evaluationDraft,
    sources: evaluationDraft.sources.map((source) => ({ ...source, allowedUses: ["TRAINING"] })),
  })), /lacks permission/);
});

test("a reviewer can attach a fixture rubric to an evaluation case", () => {
  const detailed = structuredClone(signoff);
  const caseId = "evaluate-fire";
  const rubric = { checks: [], turns: [{ action: "ESCALATE", followUp: null, requiredCheckIds: [], allowedCheckIds: [] }] };
  detailed.decisions = detailed.decisions.map((item) => item.caseId === caseId ? { ...item, evaluationRubric: rubric } : item);
  const edition = mergeMechanicSignoff(draftFile, JSON.stringify(detailed));
  assert.deepEqual(edition.cases.find(({ id }) => id === caseId)?.evaluationRubric, rubric);
  assert.ok(createMechanicReviewPacket(draftFile).cases.every((item) => !Object.hasOwn(item, "evaluationRubric")));
});

test("the packet rejects source and privacy defects before dispatch", () => {
  const invalid = structuredClone(draft);
  invalid.cases[0].input.symptom = "VIN ZFFEW59A080159742";
  invalid.sources[0].allowedUses = ["EVALUATION"];
  assert.throws(() => createMechanicReviewPacket(JSON.stringify(invalid)), /Remove VINs/);
  assert.throws(() => createMechanicReviewPacket(JSON.stringify(invalid)), /lacks permission/);
});

test("merging rejects changed drafts, incomplete or duplicated decisions, and self-review", () => {
  assert.throws(() => mergeMechanicSignoff(`${draftFile}\n`, JSON.stringify(signoff)), /fingerprint/);
  assert.throws(() => mergeMechanicSignoff(draftFile, JSON.stringify({ ...signoff, decisions: signoff.decisions.slice(1) })), /exactly one/);
  assert.throws(() => mergeMechanicSignoff(draftFile, JSON.stringify({ ...signoff, decisions: [...signoff.decisions.slice(1), signoff.decisions[1]] })), /exactly one/);
  assert.throws(() => mergeMechanicSignoff(draftFile, JSON.stringify({ ...signoff, reviewer: draft.cases[0].author })), /author and reviewer/);
  assert.throws(() => mergeMechanicSignoff(draftFile, JSON.stringify({ ...signoff, decisions: template.decisions })));
});
