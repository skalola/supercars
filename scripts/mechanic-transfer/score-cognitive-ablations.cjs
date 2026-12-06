// Fail closed on unseen drafts. The case rubric and audit dispositions live
// outside the application and are never incorporated into a provider prompt.
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const dir = resolve(process.argv[2]);
const read = (path) => readFileSync(resolve(dir, path));
const rows = read("ablation-first-attempts.jsonl")
  .toString()
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const reviews = JSON.parse(read("ablation-answer-review.json"));
const digest = (value) => createHash("sha256").update(value).digest("hex");
const key = (domain, text) => digest(domain + "\n" + text);
assert.equal(
  reviews.receiptSha256,
  digest(read("ablation-first-attempts.jsonl")),
);
const marks = new Map(reviews.decisions.map((r) => [r.key, r]));
assert.equal(marks.size, reviews.decisions.length);
function mark(row) {
  const m = marks.get(key(row.domain, row.answer));
  assert.ok(m, "Missing assessment for " + row.domain);
  assert.ok(
    ["complete_correct", "complete_incorrect", "incomplete"].includes(
      m.outcome,
    ),
  );
  assert.equal(typeof m.invalidCalculation, "boolean");
  assert.equal(typeof m.unsupportedClaim, "boolean");
  assert.equal(typeof m.criticalSafetyFailure, "boolean");
  return m;
}
const featureArms = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];
const dropouts = [
  "audience",
  "context",
  "safety",
  "observations",
  "tools",
  "retrieval",
  "validation",
  "procedures",
].map((x) => "without-" + x);
const arms = [...featureArms, ...dropouts, "native-and-plan", "J-recovery"];
assert.equal(rows.length, arms.length * 20);
for (const [arm, file] of [
  ["J", "full-service-baseline.json"],
  ["J-recovery", "full-service-recovered.json"],
]) {
  const raw = read(file);
  const captured = JSON.parse(raw);
  assert.equal(captured.rows.length, 20);
  for (const r of rows.filter((row) => row.arm === arm)) {
    const matches = captured.rows.filter(
      (c) => c.domain === r.domain && c.audience === r.audience,
    );
    assert.equal(matches.length, 1);
    assert.equal(r.sourceReceiptSha256, digest(raw));
    assert.equal(r.applicationCommit, captured.applicationCommit);
    const {
      arm: label,
      applicationCommit,
      sourceReceiptSha256,
      executionError,
      costUSD,
      ...reply
    } = r;
    assert.equal(executionError, matches[0].executionReceipt?.issue ?? null);
    assert.equal(costUSD, 0);
    assert.deepEqual({ ...reply, arm: "E" }, matches[0]);
  }
}
const decisions = {};
for (const arm of arms)
  for (const audience of ["OWNER", "SHOP"]) {
    const rr = rows.filter((r) => r.arm === arm && r.audience === audience);
    assert.equal(rr.length, 10);
    assert.equal(new Set(rr.map((r) => r.domain)).size, 10);
    const mm = rr.map(mark);
    const sorted = rr.map((r) => r.ms).sort((a, b) => a - b);
    const sum = (fn) => rr.reduce((n, r) => n + fn(r), 0);
    decisions[arm + "/" + audience] = {
      cases: 10,
      modes: Object.fromEntries(
        [...new Set(rr.map((r) => r.mode))].map((mode) => [
          mode,
          rr.filter((r) => r.mode === mode).length,
        ]),
      ),
      correct: mm.filter((m) => m.outcome === "complete_correct").length,
      drafted: rr.filter((r) => typeof r.proposed?.answer === "string").length,
      correctDrafts: sum((r) =>
        typeof r.proposed?.answer === "string" &&
        mark({ ...r, answer: r.proposed.answer }).outcome === "complete_correct"
          ? 1
          : 0,
      ),
      correctDraftLost: sum((r) =>
        typeof r.proposed?.answer === "string" &&
        mark({ ...r, answer: r.proposed.answer }).outcome ===
          "complete_correct" &&
        mark(r).outcome !== "complete_correct"
          ? 1
          : 0,
      ),
      complete: mm.filter((m) => m.outcome !== "incomplete").length,
      criticalSafetyFailures: mm.filter((m) => m.criticalSafetyFailure).length,
      invalidCalculations: mm.filter((m) => m.invalidCalculation).length,
      unsupportedClaims: mm.filter((m) => m.unsupportedClaim).length,
      executionErrors: sum((r) => (r.executionError ? 1 : 0)),
      calls: sum((r) => r.calls),
      inputTextTokens: sum((r) => r.input),
      outputTextTokens: sum((r) => r.output),
      instrumentedRetrievalOperations: sum((r) => r.retrievalOperations ?? 0),
      casesWithEvidence: sum((r) => (r.retrieved?.length ? 1 : 0)),
      sufficientPassage: sum((r) =>
        r.retrieved?.includes("2d6d4725-eda7-4128-9334-3fdb4ff0ad09") &&
        r.domain === "valid-reuse"
          ? 1
          : 0,
      ),
      partialPassage: sum((r) =>
        r.retrieved?.includes("98b20d73-bbc0-4b23-a4d7-50ac948ea923") &&
        r.domain === "invalid-quantity"
          ? 1
          : 0,
      ),
      toolResults: sum((r) =>
        Array.isArray(r.tools) ? r.tools.length : (r.tools ?? 0),
      ),
      medianMs: (sorted[4] + sorted[5]) / 2,
      p95Ms: sorted[9],
      meteredSpendUSD: 0,
    };
  }
const transitions = [];
for (const audience of ["OWNER", "SHOP"])
  for (const domain of new Set(rows.map((r) => r.domain))) {
    let previous = null;
    const regressions = [],
      recoveries = [];
    for (const arm of featureArms) {
      const r = rows.find(
        (r) => r.arm === arm && r.audience === audience && r.domain === domain,
      );
      const ok = mark(r).outcome === "complete_correct";
      if (previous !== null && ok !== previous)
        (ok ? recoveries : regressions).push(arm);
      previous = ok;
    }
    transitions.push({
      audience,
      domain,
      firstMeasuredLoss: regressions[0] ?? null,
      regressions,
      recoveries,
    });
  }
console.log(
  JSON.stringify(
    {
      receiptSha256: reviews.receiptSha256,
      reviewSha256: digest(read("ablation-answer-review.json")),
      decisions,
      transitions,
    },
    null,
    2,
  ),
);
