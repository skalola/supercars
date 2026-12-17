import test from "node:test";
import assert from "node:assert/strict";
import { assessCoverage, evidenceUses } from "./evidence-coverage.mjs";

const source = (override = {}) => ({
  code: "reference",
  revision: "v2",
  active: true,
  approvedUses: [...evidenceUses],
  ...override,
});
const published = (override = {}) => ({
  id: "a",
  status: "PUBLISHED",
  affirmed: true,
  uses: [...evidenceUses],
  source: source(),
  ...override,
});
const nominated = (override = {}) => ({
  assertion: "a",
  source: "reference",
  revision: "v2",
  premise: "MATCH",
  completeness: "COMPLETE",
  ...override,
});
function run({ catalog = [published()], candidates = [nominated()], retrieval = {}, inventoryReviewed = true } = {}) {
  return assessCoverage({
    catalog,
    review: { candidates, inventoryReviewed },
    retrieval: { queries: 1, rawIds: [], passageIds: [], ...retrieval },
  });
}

const cases = [
  ["no authorized nomination", { candidates:[] }, "MISSING_AUTHORIZED_KNOWLEDGE"],
  ["unreviewed inventory", { candidates:[], inventoryReviewed:false }, "UNOBSERVED"],
  ["retrieval was skipped", { retrieval:{ queries:0 } }, "RETRIEVAL_NOT_RUN"],
  ["unrelated match is a retrieval miss", { retrieval:{ rawIds:["other"] } }, "RETRIEVAL_MISS"],
  ["physical mismatch on retrieved assertion", { candidates:[nominated({ premise:"MISMATCH" })], retrieval:{ passageIds:["a"] } }, "PHYSICAL_APPLICABILITY_MISMATCH"],
  ["unknown premise", { candidates:[nominated({ premise:"UNKNOWN" })], retrieval:{ rawIds:["a"] } }, "APPLICABILITY_UNRESOLVED"],
  ["applicable incomplete source", { candidates:[nominated({ completeness:"PARTIAL" })], retrieval:{ passageIds:["a"] } }, "INCOMPLETE_EVIDENCE"],
  ["unknown completeness", { candidates:[nominated({ completeness:"UNKNOWN" })], retrieval:{ passageIds:["a"] } }, "COMPLETENESS_UNRESOLVED"],
  ["applicable complete source", { retrieval:{ passageIds:["a"] } }, "COMPLETE_SOURCE_SUPPORT"],
];
for (const [label, input, expected] of cases) {
  test(label, () => assert.equal(run(input).status, expected));
}

for (const [label, record, expected] of [
  ["source withdrawn", published({ source:source({ active:false }) }), "NOT_ACTIVE_PUBLISHED"],
  ["assertion withdrawn", published({ status:"WITHDRAWN" }), "NOT_ACTIVE_PUBLISHED"],
  ["affirmation removed", published({ affirmed:false }), "NOT_ACTIVE_PUBLISHED"],
  ["channel removed on assertion", published({ uses:["PROVIDER_CONTEXT"] }), "NOT_AUTHORIZED"],
  ["provider grant removed on source", published({ source:source({ approvedUses:["CONSUMER_DISPLAY"] }) }), "NOT_AUTHORIZED"],
  ["historical receipt refers to superseded revision", published({ source:source({ revision:"v3" }) }), "SOURCE_REVISION_MISMATCH"],
]) {
  test(label, () => {
    const report = run({ catalog:[record], retrieval:{ rawIds:["a"],passageIds:["a"] } });
    assert.equal(report.status, "MISSING_AUTHORIZED_KNOWLEDGE");
    assert.equal(report.candidates[0].availability, expected);
  });
}

test("a partial source that was not retrieved retains both facts", () => {
  const report = run({ candidates:[nominated({ completeness:"PARTIAL" })] });
  assert.equal(report.status,"RETRIEVAL_MISS");
  assert.equal(report.authorizedSourceSupport,"PARTIAL");
});

test("run refuses duplicate catalog identities rather than picking an arbitrary revision", () => {
  assert.throws(() => run({ catalog:[published(),published({ source:source({ revision:"v3" }) })] }), /ambiguous/);
});

test("applicable raw nominations do not count as admitted knowledge", () => {
  const report = run({ retrieval: {rawIds: ["a"]} });
  assert.equal(report.authorizedSourceSupport, "COMPLETE");
  assert.equal(report.status, "APPLICABLE_CANDIDATE_NOT_ADMITTED");
});

test("complete raw support does not mask an incomplete admitted passage", () => {
  const report = run({
    catalog: [published(), published({ id: "b" })],
    candidates: [nominated({ completeness: "PARTIAL" }), nominated({ assertion: "b" })],
    retrieval: { rawIds: ["a", "b"], passageIds: ["a"] },
  });
  assert.equal(report.authorizedSourceSupport, "COMPLETE");
  assert.equal(report.status, "INCOMPLETE_EVIDENCE");
});
