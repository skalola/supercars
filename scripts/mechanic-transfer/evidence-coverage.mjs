// Offline receipt adjudication. Nomination, premise and completeness come from
// independent review. Retrieval output cannot certify any of them.
import assert from "node:assert/strict";

export const evidenceUses = Object.freeze(["CONSUMER_DISPLAY", "PROVIDER_CONTEXT"]);
const allowedPremises = new Set(["MATCH", "MISMATCH", "UNKNOWN"]);
const allowedCompleteness = new Set(["COMPLETE", "PARTIAL", "UNKNOWN"]);

export function assessCoverage({ catalog, review, retrieval, requiredUses = evidenceUses }) {
  assert.ok(review && Array.isArray(review.candidates));
  assert.equal(typeof review.inventoryReviewed, "boolean");
  assert.ok(Number.isInteger(retrieval.queries) && retrieval.queries >= 0);
  assert.ok(Array.isArray(retrieval.rawIds) && Array.isArray(retrieval.passageIds));
  const catalogById = new Map(catalog.map(record => [record.id, record]));
  assert.equal(catalogById.size, catalog.length, "ambiguous assertion identities");
  const rawIds = new Set(retrieval.rawIds);
  const passageIds = new Set(retrieval.passageIds);
  const seenCandidates = new Set();
  const candidates = review.candidates.map(candidate => {
    assert.ok(!seenCandidates.has(candidate.assertion), "duplicate review assertion");
    seenCandidates.add(candidate.assertion);
    assert.ok(allowedPremises.has(candidate.premise));
    assert.ok(allowedCompleteness.has(candidate.completeness));
    const record = catalogById.get(candidate.assertion);
    const excluded = !record ? "NOT_IN_CATALOG"
      : record.source.code !== candidate.source || record.source.revision !== candidate.revision ? "SOURCE_REVISION_MISMATCH"
      : record.status !== "PUBLISHED" || record.source.active !== true || record.affirmed !== true ? "NOT_ACTIVE_PUBLISHED"
      : !requiredUses.every(use => record.uses?.includes(use) && record.source.approvedUses?.includes(use)) ? "NOT_AUTHORIZED"
      : null;
    return {
      assertion: candidate.assertion,
      source: candidate.source,
      revision: candidate.revision,
      availability: excluded ?? "AUTHORIZED",
      retrieval: passageIds.has(candidate.assertion) ? "PASSAGE" : rawIds.has(candidate.assertion) ? "RAW_MATCH" : "NOT_RETRIEVED",
      premise: candidate.premise,
      completeness: candidate.completeness,
    };
  });
  const authorized = candidates.filter(row => row.availability === "AUTHORIZED");
  const retrieved = authorized.filter(row => row.retrieval !== "NOT_RETRIEVED");
  const applicable = retrieved.filter(row => row.premise === "MATCH");
  const admitted = applicable.filter(row => row.retrieval === "PASSAGE");
  let status;
  if (!authorized.length) status = review.inventoryReviewed ? "MISSING_AUTHORIZED_KNOWLEDGE" : "UNOBSERVED";
  else if (!retrieved.length) status = retrieval.queries > 0 ? "RETRIEVAL_MISS" : "RETRIEVAL_NOT_RUN";
  else if (!applicable.length) status = retrieved.every(row => row.premise === "MISMATCH") ? "PHYSICAL_APPLICABILITY_MISMATCH" : "APPLICABILITY_UNRESOLVED";
  else if (!admitted.length) status = "APPLICABLE_CANDIDATE_NOT_ADMITTED";
  else if (admitted.some(row => row.completeness === "COMPLETE")) status = "COMPLETE_SOURCE_SUPPORT";
  else if (admitted.some(row => row.completeness === "UNKNOWN")) status = "COMPLETENESS_UNRESOLVED";
  else status = "INCOMPLETE_EVIDENCE";
  return {
    status,
    authorizedSourceSupport: authorized.some(row => row.premise === "MATCH" && row.completeness === "COMPLETE") ? "COMPLETE"
      : authorized.some(row => row.premise === "MATCH" && row.completeness === "PARTIAL") ? "PARTIAL"
      : "NOT_ESTABLISHED",
    candidates,
    unrelatedRawIds: [...rawIds].filter(id => catalogById.has(id) && !seenCandidates.has(id)),
    unknownRawIds: [...rawIds].filter(id => !catalogById.has(id)),
    unrelatedPassageIds: [...passageIds].filter(id => !seenCandidates.has(id)),
  };
}
