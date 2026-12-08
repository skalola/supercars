import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

// Offline evaluator. Supply a local manifest with arms ({file, sha256}) and
// cases ({arm, audience, index, family, expected}). Expected fields are
// decision, status, stage, and pinned. Use null for absent verdict fields.
// A receipt and an independently adjudicated expectation are separate inputs.
const [manifestPath, outputPath] = process.argv.slice(2);
if (!manifestPath || !outputPath) throw Error("Supply a local manifest path and a new output path");
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
assert.ok(Object.keys(manifest.arms).length > 0 && manifest.cases.length > 0, "Supply arms and cases");
const arms = Object.fromEntries(Object.entries(manifest.arms).map(([name, arm]) => {
  const bytes = readFileSync(resolve(dirname(manifestPath), arm.file));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  assert.equal(sha256, arm.sha256, "Receipt digest changed");
  const rows = bytes.toString("utf8").trim().split("\n").map(line => JSON.parse(line));
  const [header] = rows;
  assert.equal(header.kind, "start");
  assert.equal(rows.at(-1).kind, "end");
  const replies = new Map();
  for (const reply of rows.filter(row => row.kind === "reply")) {
    const key = JSON.stringify([reply.audience, reply.developmentIndex]);
    assert.ok(!replies.has(key), "Repeated audience and case index");
    replies.set(key, reply);
  }
  return [name, { header, sha256, replies }];
}));
const [first] = Object.values(arms);
for (const { header } of Object.values(arms)) {
  assert.ok(header.applicationCommit && header.buildId && header.questionsSha256, "Missing frozen build provenance");
  for (const field of ["applicationCommit", "buildId", "questionsSha256", "driverSha256"]) {
    assert.equal(header[field], first.header[field], "Compared arms must use the same frozen inputs");
  }
}

function grade(expected, actual) {
  if (actual.decision !== expected.decision) return { score: 0, code: "REUSE_GATE", feedback: "Preserve the verified eligibility decision." };
  if (actual.status !== expected.status) return { score: 0, code: "EVIDENCE_STATUS", feedback: "Preserve whether evidence supports a finding, is missing, or conflicts." };
  if (actual.stage !== expected.stage) return { score: 0, code: "EVIDENCE_STAGE", feedback: "Bind the finding or requested measurement to the verified stage." };
  if (actual.pinned !== expected.pinned) return { score: 0, code: "STRATEGY_PROVENANCE", feedback: "Preserve the published strategy identity and revision when execution is verified." };
  return { score: 1, code: "MATCH", feedback: "Verified stage feedback matches." };
}

const seen = new Set();
const cases = manifest.cases.map(({ arm, audience, index, family, expected }) => {
  const receipt = Object.hasOwn(arms, arm) ? arms[arm] : undefined;
  const key = JSON.stringify([audience, index]);
  const caseKey = JSON.stringify([arm, audience, index, family]);
  assert.ok(!seen.has(caseKey), "Repeated expectation");
  seen.add(caseKey);
  assert.ok(receipt?.replies.has(key), "Missing attributed reply");
  for (const field of ["decision", "status", "stage"]) {
    assert.ok(expected[field] === null || typeof expected[field] === "string", "Invalid expected " + field);
  }
  assert.equal(typeof expected.pinned, "boolean");
  const trace = receipt.replies.get(key).runs?.at(-1)?.trace;
  assert.ok(trace, "Missing verifier trace");
  const execution = trace.adaptiveExecution?.result ?? trace.adaptiveExecution;
  const decisions = (trace.adaptiveDecisions ?? []).filter(item => item.family === family);
  assert.ok(decisions.length <= 1, "Ambiguous family decision");
  const actual = {
    decision: decisions[0]?.decision ?? null,
    status: execution?.status ?? null,
    stage: execution?.stage ?? execution?.hypothesis ?? null,
    pinned: typeof trace.skillId === "string" && Boolean(trace.skillId) &&
      Number.isInteger(trace.skillRevision) && trace.skillRevision > 0,
  };
  const observed = grade(expected, actual);
  // Inject one change at the stage boundary. These are deliberate controls,
  // not measurements of how often the model generates that error.
  const mutation = !expected.status
    ? { ...expected, decision: "VERIFIED_REUSE", status: "HYPOTHESIS", pinned: true }
    : expected.status !== "HYPOTHESIS"
      ? { ...expected, status: "HYPOTHESIS" }
      : expected.stage !== null
        ? { ...expected, stage: null }
        : { ...expected, pinned: !expected.pinned };
  const negative = grade(expected, mutation);
  const provenanceControl = expected.pinned ? grade(expected, { ...expected, pinned: false }) : null;
  return { arm, audience, index, family, observed, negative, provenanceControl };
});

const counts = {
  observedCases: cases.length,
  observedMatches: cases.filter(item => item.observed.score === 1).length,
  withheldCases: manifest.cases.filter(item => item.expected.status !== "HYPOTHESIS").length,
  mutationsRejected: cases.filter(item => item.negative.score === 0).length,
  provenanceControlsRejected: cases.filter(item => item.provenanceControl?.score === 0).length,
};
writeFileSync(outputPath, JSON.stringify({
  scope: "Offline verifier receipt contract replay. Injected errors do not estimate model error or optimizer uplift.",
  calls: { provider: 0, optimizer: 0 },
  receipts: Object.entries(arms).map(([arm, receipt]) => ({ arm, sha256: receipt.sha256 })),
  counts,
  cases,
}, null, 2) + "\n", { flag: "wx" });
if (counts.observedCases !== counts.observedMatches || counts.mutationsRejected !== counts.observedCases) process.exitCode = 1;
console.log(JSON.stringify(counts));
