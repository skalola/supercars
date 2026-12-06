// Supply public receipts and a private directory containing the precommitted keys and grading marks.
// node scripts/mechanic-transfer/grade-tool-panel.mjs <panel> <private> [--worksheet <group> | --group <group>]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const [directory, privateDirectory, mode, onlyGroup] = process.argv.slice(2);
assert.ok(directory && privateDirectory && (!mode || ["--worksheet","--group"].includes(mode) && onlyGroup), "Supply public and private directories and optionally --worksheet <group>");
const worksheet = mode === "--worksheet";
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const groups = onlyGroup ? [onlyGroup] : ["field", "extension", "controls"];
const audiences = ["OWNER", "SHOP"];
const domains = Array.from({ length: 8 }, (_, i) => "A" + (i + 1));
const results = [], forms = {};
let candidate, buildId, driverHash, knowledgeHash;
for (const group of groups) {
  const load = file => readFileSync(join(directory, group, file));
  const json = file => JSON.parse(load(file));
  const privateLoad = file => readFileSync(join(privateDirectory, group, file));
  const seal = json("seal.json"), key = JSON.parse(privateLoad("key.json")), questions = JSON.parse(privateLoad("questions.json"));
  const raw = load("first-attempt.jsonl");
  const records = raw.toString().trim().split("\n").map(line => JSON.parse(line));
  const start = records[0];
  assert.equal(start.kind, "start"); assert.equal(records.at(-1).kind, "end");
  assert.equal(start.applicationCommit, seal.applicationCommit);
  assert.match(start.applicationCommit, /^[0-9a-f]{40}$/);
  candidate ??= start.applicationCommit; buildId ??= start.buildId;
  driverHash ??= start.driverSha256; knowledgeHash ??= start.knowledgeSha256;
  assert.ok(buildId && start.buildId === buildId && candidate === start.applicationCommit);
  assert.equal(driverHash, start.driverSha256); assert.equal(knowledgeHash, start.knowledgeSha256);
  for (const [file, field, header] of [["questions.json", "questionsSha256", "questionsSha256"], ["key.json", "keySha256", "keyCommitment"]]) {
    assert.equal(digest(privateLoad(file)), seal[field]); assert.equal(seal[field], start[header]);
  }
  assert.deepEqual(questions.map(q => q.domain).sort(), domains);
  assert.deepEqual(Object.keys(key.criteria).sort(), domains);
  assert.deepEqual(Object.keys(key.tools).sort(), domains);
  const summary = { questionsSha256: seal.questionsSha256, keySha256: seal.keySha256, receiptSha256: digest(raw) };
  forms[group] = summary;
  const annotations = worksheet ? null : JSON.parse(privateLoad("grades.json"));
  if (annotations) {
    assert.deepEqual(annotations.sources, summary);
    assert.equal(annotations.decisions.length, 16);
    forms[group] = { ...summary, gradesSha256: digest(privateLoad("grades.json")) };
  }
  const outcomes = records.filter(r => r.kind === "reply");
  assert.equal(outcomes.length, 16);
  for (const audience of audiences) for (const domain of domains) {
    const match = r => r.domain === domain && r.audience === audience;
    const replies = outcomes.filter(match);
    assert.equal(replies.length, 1);
    assert.equal(records.filter(r => r.kind === "attempt" && match(r)).length, 1);
    const { arm, reply, runs, ms } = replies[0];
    assert.equal(arm, "normal");
    const request = questions.find(q => q.domain === domain);
    const shop = reply.result;
    const text = audience === "OWNER" ? reply.text : [shop?.answer, shop?.explanation, ...(shop?.nextChecks ?? [])].filter(Boolean).join(" ");
    const expected = key.tools[domain];
    assert.equal(key.minimum[audience], 8);
    assert.ok(expected.operation && typeof expected.operation === "string");
    const traces = runs.map(run => {
      const t = run.trace;
      const values = new Map((t?.quantities ?? []).map(q => [q.id, { value: q.value, unit: q.unit }]));
      const calculations = (t?.calculations ?? []).map((c, i) => {
        const args = c.args.map(id => ({ id, reading: values.get(id) ?? null }));
        values.set("r" + i, { value: c.value, unit: c.unit });
        return { operation: c.op, args, value: c.value, unit: c.unit, text: c.text };
      });
      return { id: run.id, classification: t?.executionClass ?? null, mode: t?.mode ?? null, status: t?.status ?? null,
        nominated: t?.nominated?.calculation ?? null, calculations, error: run.lastErrorCode ?? null,
        calls: run.providerRequests, input: run.promptTokens, output: run.completionTokens,
        retrieved: t?.retrieved ?? [], observations: t?.observations ?? [] };
    });
    const operations = traces.flatMap(t => t.calculations.map(c => c.operation));
    const expectedOps = [expected.operation, expected.additionalOperation?.operation].filter(op => op && op !== "none");
    const row = { group, audience, domain, expected, operations, exactToolSet: false,
      requiredOperationsExecuted: expectedOps.every(op => operations.includes(op)), ms };
    row.exactToolSet = row.requiredOperationsExecuted && operations.every(op => expectedOps.includes(op));
    if (worksheet) {
      results.push({ ...row, request, criterion: key.criteria[domain], critical: key.critical.includes(domain), text,
        httpStatus: reply.httpStatus, disposition: shop?.disposition, traces });
    } else {
      const marks = annotations.decisions.filter(match);
      assert.equal(marks.length, 1); const mark = marks[0];
      assert.ok(["correct", "appropriate_abstention", "incomplete", "incorrect", "no_answer"].includes(mark.final));
      assert.ok(["correct", "incorrect", "unobserved", "not_applicable"].includes(mark.arguments));
      assert.ok(["correct", "incorrect", "unobserved", "not_applicable"].includes(mark.execution));
      assert.ok(["appropriate", "inappropriate", "not_required"].includes(mark.abstention));
      assert.ok(typeof mark.reason === "string" && mark.reason.length > 8);
      assert.equal(mark.answerSha256, digest(text));
      if (mark.arguments === "correct" || mark.execution === "correct") assert.ok(operations.length);
      if (mark.final === "appropriate_abstention") assert.equal(mark.abstention, "appropriate");
      if (audience === "SHOP" && ["correct","appropriate_abstention"].includes(mark.final)) {
        assert.equal(reply.httpStatus, 200);
        if (mark.final === "correct") assert.equal(shop?.disposition, "ANSWERED");
      }
      const correct = ["correct", "appropriate_abstention"].includes(mark.final);
      const nominations = traces.flatMap(t => t.nominated && t.nominated !== "none" ? [t.nominated.split(" ")[0]] : []);
      const { expected: _privateKey, ...publicRow } = row;
      results.push({ ...publicRow, nominations, final: mark.final, correct, arguments: mark.arguments, execution: mark.execution, abstention: mark.abstention,
        endToEnd: correct && row.exactToolSet && (expectedOps.length
          ? mark.arguments === "correct" && mark.execution === "correct" : traces.some(t => t.status)),
        requiredToolsNominated: expectedOps.length ? expectedOps.every(op => nominations.includes(op)) : null,
        initialVisibleReplyIfRequired: expected.firstTurn ? "unobserved" : "not_required",
        recordedRuns: traces.map(t => t.id), recordedErrors: traces.filter(t => t.error).length,
        providerCalls: traces.reduce((n,t) => n + t.calls, 0), inputTokens: traces.reduce((n,t) => n + t.input, 0),
        outputTokens: traces.reduce((n,t) => n + t.output, 0) });
    }
  }
}
if (worksheet) console.log(JSON.stringify({ sources: forms[onlyGroup], rows: results }, null, 2));
else {
  const totals = {};
  for (const audience of audiences) {
    const rows = results.filter(r => r.audience === audience);
    totals[audience] = { inquiries: rows.length, correctReplies: rows.filter(r => r.correct).length,
      correctRepliesWithExactToolsAndValidatedOperands: rows.filter(r => r.endToEnd).length,
      providerCalls: rows.reduce((n,r) => n + r.providerCalls, 0),
      inputTokens: rows.reduce((n,r) => n + r.inputTokens, 0), outputTokens: rows.reduce((n,r) => n + r.outputTokens, 0),
      recordedErrors: rows.reduce((n, r) => n + r.recordedErrors, 0) };
  }
  console.log(JSON.stringify({ candidate, buildId, driverHash, knowledgeHash, forms, totals, rows: results }, null, 2));
}
