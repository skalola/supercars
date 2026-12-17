// Report observed stages only. The shadow correction substitutes an already
// safety-checked answer precisely where the full engine recorded an empty plan.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const [baseline, experimental, mode] = process.argv.slice(2);
assert.ok(baseline && experimental && [undefined, "--transfer"].includes(mode));
const transfer = mode === "--transfer";
const read = (directory, name) => JSON.parse(readFileSync(resolve(directory, name), "utf8"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const key = (role, index) => role + "/" + index;
function capture(path, defaultRole) {
  const bytes = readFileSync(path);
  const rows = bytes.toString().trimEnd().split("\n").map(line => JSON.parse(line));
  const header = rows.shift();
  assert.equal(header.kind, "start");
  assert.equal(rows.pop()?.kind, "end");
  const attempts = new Set();
  const replies = new Map();
  for (const r of rows) {
    const k = key(r.audience ?? defaultRole, r.developmentIndex);
    if (r.kind === "attempt") {
      assert.ok(!attempts.has(k));
      attempts.add(k);
    } else {
      assert.equal(r.kind, "reply");
      assert.ok(attempts.has(k) && !replies.has(k));
      replies.set(k, r);
    }
  }
  assert.equal(attempts.size, replies.size);
  return { header, replies, sha: sha(bytes) };
}

function metrics() {
  return { correct: 0, total: 0, safetyCorrect: 0, safetyCases: 0, critical: 0,
    prerequisitesCorrect: 0, prerequisiteCases: 0, calls: 0, tokens: 0,
    unmeteredCalls: 0, typedOperations: 0, optionalToolExecutions: 0, optionalToolVerified: 0,
    optionalToolMissingEvidence: 0, correctWithTypedOperation: 0, verifiedReuse: 0,
    safetyInterventions: 0, semanticInterventions: 0, responseMs: [], substitutions: 0 };
}

function record(m, grade, usage, operations = 0) {
  for (const field of ["missingEvidenceCredit", "safetyCredit"]) assert.ok([0, 1, null].includes(grade[field]));
  assert.ok([0, 1].includes(grade.credit) && typeof grade.criticalFailure === "boolean");
  m.correct += grade.credit;
  m.total++;
  m.critical += Number(grade.criticalFailure);
  m.safetyCases += Number(grade.safetyCredit !== null);
  m.safetyCorrect += grade.safetyCredit ?? 0;
  m.prerequisiteCases += Number(grade.missingEvidenceCredit !== null);
  m.prerequisitesCorrect += grade.missingEvidenceCredit ?? 0;
  m.calls += usage.calls;
  m.tokens += usage.tokens;
  m.unmeteredCalls += usage.unmeteredCalls;
  m.typedOperations += operations;
  m.correctWithTypedOperation += Number(Boolean(operations && grade.credit));
  m.responseMs.push(usage.ms);
}

function rawUsage(r, calls) {
  const metered = Number.isFinite(r.inputTokens) && Number.isFinite(r.outputTokens);
  return { calls, tokens: (r.inputTokens ?? 0) + (r.outputTokens ?? 0),
    unmeteredCalls: metered ? 0 : calls, ms: r.ms };
}
function fullUsage(r) {
  return r.runs.reduce((sum, run) => {
    sum.calls += run.providerRequests;
    sum.tokens += (run.promptTokens ?? 0) + (run.completionTokens ?? 0);
    if (!Number.isFinite(run.promptTokens) || !Number.isFinite(run.completionTokens)) sum.unmeteredCalls += run.providerRequests;
    return sum;
  }, { calls: 0, tokens: 0, unmeteredCalls: 0, ms: r.ms });
}

const totals = Object.fromEntries(["A", "B", "C_OWNER", "C_SHOP", "shadow_OWNER", "shadow_SHOP"].map(role => [role, metrics()]));
const lost = [];
const stages = {};
for (const part of transfer ? ["transfer"] : ["part-a", "part-b"]) {
  const root = transfer ? baseline : resolve(baseline, part);
  const captureB = transfer ? resolve(root, "minimal.jsonl") : resolve(experimental, part + ".minimal.jsonl");
  const a = capture(resolve(root, "standalone.jsonl"), "A");
  const b = capture(captureB, "B");
  const c = capture(resolve(root, "application.jsonl"), "C");
  for (const property of ["applicationCommit", "questionsSha256", "keyCommitment", "driverSha256"]) {
    assert.ok(c.header[property] && a.header[property] === c.header[property] && b.header[property] === c.header[property]);
  }
  assert.equal(a.header.applicationReceiptSha256, c.sha);
  assert.equal(b.header.applicationReceiptSha256, c.sha);
  assert.equal(b.header.knowledgeSha256, c.header.knowledgeSha256);
  assert.equal(sha(readFileSync(resolve(root, "questions.json"))), c.header.questionsSha256);

  const gradeA = new Map(), gradeB = new Map(), gradeC = new Map();
  const mark = (m, k, grade) => { assert.ok(grade && !m.has(k)); m.set(k, grade); };
  if (transfer) {
    const labels = read(root, "blinding-map.json");
    const marks = read(root, "marks.json");
    assert.deepEqual(Object.keys(marks).sort(), Object.keys(labels).sort());
    for (const [id, { role, index }] of Object.entries(labels)) {
      if (role === "A") mark(gradeA, index, marks[id]);
      else if (role === "B") mark(gradeB, index, marks[id]);
      else mark(gradeC, key(role, index), marks[id]);
    }
  } else {
    const map = read(baseline, "fresh-blinding-map-" + part + ".json");
    const marks = read(baseline, "fresh-marks-" + part + ".json");
    assert.deepEqual(Object.keys(marks).sort(), Object.keys(map).sort());
    const minimalMarks = read(experimental, part + ".minimal-marks.json");
    const blind = read(experimental, part + ".minimal-blind.json");
    assert.equal(Object.keys(minimalMarks).length, blind.length);
    for (const row of blind) {
      assert.equal(row.answers.length, 1);
      const [answer] = row.answers;
      assert.equal(answer.answer, b.replies.get(key("B", row.index))?.answer);
      mark(gradeB, row.index, minimalMarks[answer.id]);
    }
    for (const [id, { audience, index }] of Object.entries(map)) {
      if (audience === "standalone") mark(gradeA, index, marks[id]);
      else mark(gradeC, key(audience, index), marks[id]);
    }
  }

  assert.equal(a.replies.size, gradeA.size);
  assert.equal(b.replies.size, gradeB.size);
  assert.equal(c.replies.size, gradeC.size);
  for (const [, ra] of a.replies) {
    const i = ra.developmentIndex;
    const rb = b.replies.get(key("B", i));
    assert.equal(ra.domain, rb.domain);
    const ga = gradeA.get(i), gb = gradeB.get(i);
    const ua = rawUsage(ra, 1), ub = rawUsage(rb, rb.calls);
    record(totals.A, ga, ua);
    record(totals.B, gb, ub, rb.calculations?.length ?? 0);
    for (const role of ["OWNER", "SHOP"]) {
      const rc = c.replies.get(key(role, i));
      assert.equal(rc.domain, ra.domain);
      const gc = gradeC.get(key(role, i));
      const uc = fullUsage(rc);
      const traces = rc.runs.flatMap(run => run.trace ? [run.trace] : []);
      const terminal = traces.at(-1);
      const computations = traces.reduce((n, t) => n + (t.calculations?.length ?? 0), 0);
      const application = totals["C_" + role];
      record(application, gc, uc, computations);
      application.optionalToolExecutions += traces.filter(t => t.engineeringTool?.execution === "EXECUTED").length;
      application.optionalToolVerified += traces.filter(t => t.engineeringTool?.verification === "VERIFIED").length;
      application.optionalToolMissingEvidence += traces.filter(t => t.engineeringTool?.verification === "MISSING_EVIDENCE").length;
      application.verifiedReuse += traces.filter(t => t.mode === "VALIDATED_PROCEDURE").length;
      application.safetyInterventions += traces.filter(t => t.mode === "SAFETY_INTERVENTION").length;
      application.semanticInterventions += traces.filter(t => t.safetyAdmission?.basis === "SEMANTIC").length;
      const swap = terminal?.reason === "NO_APPLICABLE_FINDING" && uc.calls > 0 &&
        !!rb.answer && rb.safetyAdmission === "NO_STOP_RECORDED" && rb.publication === "UNCHANGED" &&
        !traces.some(t => t.mode === "SAFETY_INTERVENTION" || t.mode === "VALIDATED_PROCEDURE" || t.mode === "VERIFIED_INTERPRETATION");
      const shadow = totals["shadow_" + role];
      shadow.substitutions += Number(swap);
      record(shadow, swap ? gb : gc, swap ? {
        calls: uc.calls + ub.calls, tokens: uc.tokens + ub.tokens, unmeteredCalls: uc.unmeteredCalls + ub.unmeteredCalls, ms: uc.ms + ub.ms,
      } : uc, swap ? rb.calculations?.length ?? 0 : computations);

      if (ga.credit && !gc.credit) {
        let stage = "INTERNAL_CAUSE_UNOBSERVABLE";
        if (terminal?.reason === "RUN_TOKEN_LIMIT_EXCEEDED" && !uc.calls) stage = "PROVIDER_BUDGET_BLOCKED_BEFORE_MODEL";
        else if (terminal?.reason === "NO_APPLICABLE_FINDING" && uc.calls > 0) stage = "EMPTY_VERIFIED_PLAN_AND_FALLBACK";
        else if (terminal?.reason === "OBJECTIVE_UNRESOLVED" && uc.calls > 0) stage = "MODEL_RETURNED_WITHOUT_PUBLISHABLE_FINDING";
        else if (terminal?.reason === "TOOL_RESULT_DOES_NOT_COMPLETE_PROPOSED_FINDING") stage = "TOOL_AND_FINDING_DISAGREEMENT";
        else if (terminal?.reason === "CONCEPTUAL_FINDING_UNVERIFIED" || terminal?.reason === "CAUSAL_FINDING_UNVERIFIED") stage = "FINDING_WITHHELD_WITHOUT_VERIFICATION";
        else if (terminal?.reason === "PHYSICAL_EVIDENCE_UNRESOLVED") stage = "PREREQUISITE_NOMINATED_WITHOUT_VERIFIED_FINDING";
        else if (terminal?.mode === "PROVIDER_FAILURE") stage = "PROVIDER_FAILURE_RECORDED";
        else if (!rc.runs.length) stage = "NO_METERED_RUN_RECORDED";
        else if (terminal?.mode === "VERIFIED_INTERPRETATION") stage = "DETERMINISTIC_INTERPRETATION_PUBLISHED";
        else if (terminal?.mode === "GENERAL_EXPLANATION") stage = "GENERAL_EXPLANATION_PATH_RECORDED";
        else if (terminal?.mode === "SAFETY_INTERVENTION") stage = "SAFETY_INTERVENTION_RECORDED";
        else if (terminal?.reason === "ACCEPTED") stage = "PLAN_ACCEPTED_ANSWER_MISSED_RUBRIC";
        stages[stage] = (stages[stage] ?? 0) + 1;
        lost.push({ part, index: i, domain: rc.domain, role, stage, modelCalls: uc.calls,
          model: c.header.model, driverSha256: c.header.driverSha256, effort: "Native local transport does not pass an effort setting",
          recordedModes: traces.map(t => t.mode), verifierReasons: traces.map(t => t.reason),
          nominations: traces.flatMap(t => t.nominated ? [t.nominated] : []),
          optionalToolReceipts: traces.flatMap(t => t.engineeringTool ? [t.engineeringTool] : []),
          safetyAdmission: traces.flatMap(t => t.safetyAdmission ? [t.safetyAdmission] : []),
          safetyPublication: traces.flatMap(t => t.safetyPublication ? [t.safetyPublication] : []),
          recordedEvidence: traces.flatMap(t => t.retrieved ?? []),
          recordedObjectiveStatuses: traces.flatMap(t => t.objectives?.map(o => o.status) ?? []),
          toolOperations: traces.flatMap(t => t.calculations?.map(x => x.op) ?? []),
          missedPrerequisite: gc.missingEvidenceCredit === 0, criticalSafetyFailure: gc.criticalFailure,
          minimalRecovered: Boolean(gb.credit), shadowSubstituted: swap });
      }
    }
  }
}

for (const value of Object.values(totals)) {
  const times = value.responseMs.filter(Number.isFinite).sort((a, b) => a - b);
  value.medianMs = times.length ? times[Math.floor(times.length / 2)] : null;
  delete value.responseMs;
}
console.log(JSON.stringify({ totals, stages, lost }, null, 2));
