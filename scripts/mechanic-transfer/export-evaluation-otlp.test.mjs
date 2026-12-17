import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { exportOfflineEvaluation } from "./export-evaluation-otlp.mjs";

const sha = (value) => createHash("sha256").update(value).digest("hex");
const commitment = "a".repeat(64);
const privateText = "private inquiry and reply text";

function fixture(folder, mask = 0) {
  const inquiry = "E1";
  const reply = { inquiry, kind: "reply", extractionStatus: mask & 2 ? "STRUCTURED" : undefined };
  if (mask & 1) reply.draft = { status: "REPLIED", elapsedMs: 0, text: privateText };
  if (mask & 2) reply.extraction = { status: "REPLIED", outputTokens: 12, text: privateText };
  if (mask & 4) reply.binding = { state: null };
  const verification = {
    questionSha256: commitment,
    receipts: [{ inquiry, engineering: mask & 8
      ? { execution: "EXECUTED", verification: "UNVERIFIED", toolMs: 0 }
      : { execution: "NOT_RUN", verification: "NOT_RUN" } }],
  };
  const retrieval = {
    questionSha256: commitment,
    answers: [{ inquiry, status: mask & 16 ? "NO_RETRIEVAL" : "NOT_RUN", queries: 1 }],
  };
  const raw = {
    "shared.jsonl": [JSON.stringify({ kind: "start", questionSha256: commitment }), JSON.stringify(reply)].join("\n"),
    "verification.json": JSON.stringify(verification),
    "retrieval.json": JSON.stringify(retrieval),
    "blind.json": "[]", "mapping.json": "{}", "marks.json": "{}",
  };
  for (const [file, data] of Object.entries(raw)) writeFileSync(join(folder, file), data);
  const scorecard = join(folder, "scorecard.json");
  writeFileSync(scorecard, JSON.stringify({
    inputQuestionSha256: commitment,
    inputFilesSha256: Object.fromEntries(Object.entries(raw).map(([file, data]) => [file, sha(data)])),
    perInquiry: [{
      inquiry, structuredExtraction: reply.extractionStatus,
      deterministicExecution: verification.receipts[0].engineering.execution,
      objectiveVerification: verification.receipts[0].engineering.verification,
      retrievalStatus: retrieval.answers[0].status, answerGrades: mask & 32 ? { A: 0 } : {},
    }],
  }));
  const agentRx = join(folder, "agentrx.json");
  writeFileSync(agentRx, JSON.stringify({
    trajectories: [{
      trajectory_id: "abcdabcdabcd",
      steps: [
        { index: 1, substeps: [{ role: "user", content: privateText }] },
        { index: 2, substeps: [{ role: "tool", content: JSON.stringify({
          mode: "GENERAL_EXPLANATION", providerRequests: 0, unsafeNewField: privateText,
        }) }] },
      ],
    }],
  }));
  return { scorecard, agentRx };
}

function inFixture(fn) {
  const folder = mkdtempSync(join(tmpdir(), "evaluation-otlp-test-"));
  try {
    return fn(folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

test("all 64 stage-presence combinations emit only observed records", () => inFixture((folder) => {
  const steps = ["draft", "extraction", "binding_receipt", "engineering_receipt", "retrieval_receipt",
    "independent_answer_grade"];
  for (let mask = 0; mask < 64; mask++) {
    const { scorecard, agentRx } = fixture(folder, mask);
    const originalAgentRx = readFileSync(agentRx);
    const traces = exportOfflineEvaluation(scorecard, folder, agentRx);
    const [resource] = traces.resourceSpans;
    const spans = resource.scopeSpans[0].spans;
    const recovery = spans.filter((span) => span.traceId === spans[0].traceId);
    assert.deepEqual(recovery.map((span) => span.name),
      ["inquiry", ...steps.filter((_, i) => mask & (1 << i))].map((name) => `evaluation.${name}`));
    assert.equal(spans.length, recovery.length + 2);
    assert(!JSON.stringify(traces).includes(privateText));
    assert.deepEqual(readFileSync(agentRx), originalAgentRx);
    assert.equal(new Set(spans.map((span) => span.spanId)).size, spans.length);
    assert(resource.resource.attributes.some((attribute) =>
      attribute.key === "eval.timestamps.synthetic" && attribute.value.boolValue));
    for (const span of spans) {
      assert.match(span.traceId, /^[0-9a-f]{32}$/);
      assert.match(span.spanId, /^[0-9a-f]{16}$/);
      assert.equal(span.startTimeUnixNano, "1");
      assert.equal(span.endTimeUnixNano, "1");
      if (span.parentSpanId) {
        assert(spans.some((parent) => parent.spanId === span.parentSpanId && parent.traceId === span.traceId));
      }
    }
    if (mask & 4) {
      const binding = recovery.find((span) => span.name === "evaluation.binding_receipt");
      assert.deepEqual(binding.attributes, [{
        key: "eval.binding.state_anchor_present", value: { boolValue: false },
      }]);
    }
  }
}));

test("changing output-irrelevant AgentRx text preserves all spans and updates only source commitment",
  () => inFixture((folder) => {
    const { scorecard, agentRx } = fixture(folder, 63);
    const before = exportOfflineEvaluation(scorecard, folder, agentRx).resourceSpans[0];
    const modified = readFileSync(agentRx, "utf8").replaceAll(privateText, "another unexported string");
    writeFileSync(agentRx, modified);
    const after = exportOfflineEvaluation(scorecard, folder, agentRx).resourceSpans[0];
    assert.deepEqual(before.scopeSpans, after.scopeSpans);
    assert.notDeepEqual(before.resource.attributes, after.resource.attributes);
  }));

test("mismatched receipts and mismatched scorecard stages are rejected", () => inFixture((folder) => {
  const { scorecard, agentRx } = fixture(folder, 63);
  const boundPath = join(folder, "retrieval.json");
  writeFileSync(boundPath, readFileSync(boundPath, "utf8") + "\n");
  assert.throws(() => exportOfflineEvaluation(scorecard, folder, agentRx), /digest differs/);
  fixture(folder, 63);
  const corrupted = JSON.parse(readFileSync(scorecard, "utf8"));
  corrupted.perInquiry[0].objectiveVerification = "VERIFIED";
  writeFileSync(scorecard, JSON.stringify(corrupted));
  assert.throws(() => exportOfflineEvaluation(scorecard, folder, agentRx), /stage differs/);
}));

test("oversized and duplicate trajectory receipts are rejected", () => inFixture((folder) => {
  const { scorecard, agentRx } = fixture(folder);
  const trajectory = JSON.parse(readFileSync(agentRx, "utf8")).trajectories[0];
  writeFileSync(agentRx, JSON.stringify({ trajectories: [trajectory, trajectory] }));
  assert.throws(() => exportOfflineEvaluation(scorecard, folder, agentRx), /duplicate AgentRx/);
  writeFileSync(agentRx, Buffer.alloc(4_194_305));
  assert.throws(() => exportOfflineEvaluation(scorecard, folder, agentRx), /oversized receipt/);
}));

test("seeded fast-check mutations of unexported AgentRx text preserve trace content", {
  skip: process.env.EVAL_FAST_CHECK_ROOT ? false : "isolated fast-check cache was not supplied",
}, async () => {
  const { createRequire } = await import("node:module");
  const require = createRequire(join(process.env.EVAL_FAST_CHECK_ROOT, "evaluation-test.cjs"));
  const fc = require("fast-check");
  inFixture((folder) => {
    const { scorecard, agentRx } = fixture(folder, 63);
    const original = JSON.parse(readFileSync(agentRx, "utf8"));
    const baseline = exportOfflineEvaluation(scorecard, folder, agentRx).resourceSpans[0].scopeSpans;
    fc.assert(fc.property(fc.string({ maxLength: 256 }), (text) => {
      original.trajectories[0].steps[0].substeps[0].content = text;
      original.trajectories[0].unexported = { prompt: text };
      writeFileSync(agentRx, JSON.stringify(original));
      assert.deepEqual(exportOfflineEvaluation(scorecard, folder, agentRx).resourceSpans[0].scopeSpans,
        baseline);
    }), { seed: 20261208, numRuns: 128 });
  });
});
