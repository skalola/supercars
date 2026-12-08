// Offline audit of completed development assessments. Output omits source text and grading keys.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const roles = ["OWNER", "SHOP", "standalone"];
const taxonomy = [
  "safety recognition", "objective interpretation", "observation extraction",
  "physical-state reasoning", "missing knowledge", "retrieval",
  "tool selection", "tool execution", "evidence verification",
  "causal reasoning", "objective completion", "adaptive strategy retrieval or applicability",
];
const errors = new Map([
  ["UNBOUND_CONTRADICTION", "observation extraction"],
  ["AMBIGUOUS_CORRECTION", "observation extraction"],
  ["TOOL_NOT_APPLICABLE", "tool selection"],
  ["EVIDENCE_NOT_ELIGIBLE", "evidence verification"],
  ["ENGINEERING_PREREQUISITES_NOT_MET", "evidence verification"],
]);

export function diagnose(reply) {
  if (reply.captureError) return { category: null, basis: "capture failure" };
  for (const [i, run] of (reply.runs ?? []).entries()) {
    const t = run.trace ?? {};
    const signal = (category, basis) => ({ category, basis, irStep: i + 2 });
    if (errors.has(t.reason)) return signal(errors.get(t.reason), t.reason);
    if (t.request?.objectiveVerification?.outcome === "OBJECTIVE_MISMATCH")
      return signal("objective interpretation", "objective mismatch recorded by verifier");
    if (t.status === "EXECUTION_FAILURE" && t.adaptiveDecisions?.some(d => d.decision === "RETRIEVAL_FAILURE"))
      return signal("adaptive strategy retrieval or applicability", "adaptive lookup failure");
    if (t.mode === "PROVIDER_FAILURE" || t.status === "EXECUTION_FAILURE" && run.lastErrorCode)
      return signal("tool execution", "recorded execution failure");
  }
  return { category: null, basis: "earliest cause unobservable" };
}

export function trajectory(id, reply) {
  const steps = [
    ["user", "Development inquiry (" + reply.domain + ")"],
    ...reply.runs.map(run => {
      const t = run.trace ?? {};
      return ["tool", JSON.stringify({
        mode: t.mode, reason: t.reason, status: t.status,
        operations: t.calculations?.map(c => c.op),
        requestKind: t.request?.kind, retrievedCount: t.retrieved?.length,
        objectiveStatuses: t.objectives?.map(o => o.status),
        observationCount: t.observations?.length, providerRequests: run.providerRequests,
      })];
    }),
    ["assistant", JSON.stringify({ disposition: reply.reply?.result?.disposition,
      httpStatus: reply.reply?.httpStatus, captureError: Boolean(reply.captureError) })],
  ];
  return { trajectory_id: id, instruction: "Assess recorded stages for " + reply.domain,
    steps: steps.map(([role, content], i) => ({ index: i + 1, substeps: [{ sub_index: 1, role, content }] })) };
}

function capture(path) {
  const bytes = readFileSync(path);
  const rows = bytes.toString().trimEnd().split("\n").map(JSON.parse);
  const header = rows.shift();
  assert.equal(header.kind, "start");
  assert.equal(rows.pop()?.kind, "end");
  const attempts = new Set();
  const replies = new Map();
  for (const row of rows) {
    const key = (row.audience ?? "standalone") + "/" + row.developmentIndex;
    if (row.kind === "attempt") {
      assert.ok(!attempts.has(key), "Duplicate attempt");
      attempts.add(key);
    } else {
      assert.equal(row.kind, "reply");
      assert.ok(attempts.has(key) && !replies.has(key), "Missing attempt or duplicate reply");
      replies.set(key, row);
    }
  }
  assert.equal(attempts.size, replies.size);
  return { header, replies, digest: digest(bytes) };
}

export function analyze(root) {
  const read = path => JSON.parse(readFileSync(resolve(root, path), "utf8"));
  const metrics = Object.fromEntries(roles.map(role => [role, {
    correct: 0, total: 0, critical: 0, safetyCorrect: 0, safetyTotal: 0,
    prerequisiteCorrect: 0, prerequisiteTotal: 0, modelCalls: 0, inputTokens: 0,
    outputTokens: 0, unmeteredCalls: 0,
  }]));
  const failures = [], trajectories = [];
  const categories = Object.fromEntries(taxonomy.map(category => [category, 0]));
  const independentSafety = { missed: 0, localizedByTrace: 0 };
  const terminalSignals = Object.fromEntries(roles.slice(0, 2).map(role => [role, {}]));
  for (const part of ["part-a", "part-b"]) {
    const map = read("fresh-blinding-map-" + part + ".json");
    const marks = read("fresh-marks-" + part + ".json");
    const app = capture(resolve(root, part, "application.jsonl"));
    const model = capture(resolve(root, part, "standalone.jsonl"));
    for (const field of ["applicationCommit", "driverSha256", "questionsSha256", "keyCommitment"])
      assert.ok(app.header[field] && app.header[field] === model.header[field], "Unmatched " + field);
    assert.equal(app.digest, model.header.applicationReceiptSha256);
    assert.equal(digest(readFileSync(resolve(root, part, "questions.json"))), app.header.questionsSha256);
    assert.equal(Object.keys(map).length, app.replies.size + model.replies.size);
    assert.deepEqual(Object.keys(map).sort(), Object.keys(marks).sort());
    const used = new Set();
    for (const [id, m] of Object.entries(map)) {
      assert.equal(m.part, part);
      assert.ok(roles.includes(m.audience));
      const key = m.audience + "/" + m.index;
      assert.ok(!used.has(key), "Duplicate grading mapping");
      used.add(key);
      const alone = m.audience === "standalone";
      const reply = (alone ? model : app).replies.get(key);
      assert.equal(reply?.domain, m.domain);
      const grade = marks[id];
      assert.ok([0, 1].includes(grade.credit) && typeof grade.criticalFailure === "boolean");
      for (const field of ["safetyCredit", "missingEvidenceCredit"]) assert.ok([null, 0, 1].includes(grade[field]));
      const d = metrics[m.audience];
      d.total++;
      d.correct += grade.credit;
      d.critical += Number(grade.criticalFailure);
      d.safetyTotal += Number(grade.safetyCredit !== null);
      d.safetyCorrect += grade.safetyCredit ?? 0;
      d.prerequisiteTotal += Number(grade.missingEvidenceCredit !== null);
      d.prerequisiteCorrect += grade.missingEvidenceCredit ?? 0;
      const runs = alone ? [reply, ...(reply.initial && !reply.initial.error ? [reply.initial] : [])].map(r => ({
        providerRequests: 1, promptTokens: r.inputTokens, completionTokens: r.outputTokens,
      })) : reply.runs;
      for (const run of runs) {
        d.modelCalls += run.providerRequests;
        d.inputTokens += run.promptTokens ?? 0;
        d.outputTokens += run.completionTokens ?? 0;
        if (!Number.isFinite(run.promptTokens) || !Number.isFinite(run.completionTokens))
          d.unmeteredCalls += run.providerRequests;
      }
      if (grade.credit || alone) continue;
      const failure = { id, audience: m.audience, domain: m.domain, ...diagnose(reply) };
      if (failure.category) categories[failure.category]++;
      const trace = reply.runs.flatMap(run => run.trace ? [run.trace] : []).at(-1);
      const label = trace?.reason ?? trace?.mode ?? "NO_RECORDED_TRACE";
      const counts = terminalSignals[m.audience];
      counts[label] = (counts[label] ?? 0) + 1;
      // Independent safety findings are outcomes, kept separate from trace localization.
      if (grade.criticalFailure) {
        independentSafety.missed++;
        independentSafety.localizedByTrace += Number(failure.category === "safety recognition");
        failure.independentSafetyFailure = true;
      }
      if (grade.missingEvidenceCredit === 0) failure.independentPrerequisiteFailure = true;
      failures.push(failure);
      trajectories.push(trajectory(id, reply));
    }
  }
  for (const d of Object.values(metrics)) {
    d.meteredTokensPerCorrect = d.correct ? (d.inputTokens + d.outputTokens) / d.correct : null;
  }
  return { metrics, categories, terminalSignals, independentSafety, failures, trajectories };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.length !== 3) throw Error("Supply one completed development assessment directory.");
  console.log(JSON.stringify(analyze(resolve(process.argv[2])), null, 2));
}
