// Offline parser/planner observations are distinct from the actual application receipts.
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { createRequire } = require("node:module");
const { join, resolve } = require("node:path");
const [frozenPath, assessmentPath] = process.argv.slice(2);
assert.ok(frozenPath && assessmentPath, "Supply the frozen application directory and scored assessment directory.");
const fromCandidate = createRequire(resolve(frozenPath, "package.json"));
const { describeProblem } = fromCandidate("./modules/mechanic-intelligence/domain/physics/problem");
const { resolveEngineeringRequest } = fromCandidate("./modules/mechanic-intelligence/domain/physics/engineering-request");
const file = (...parts) => readFileSync(join(assessmentPath, ...parts), "utf8");
const json = (...parts) => JSON.parse(file(...parts));
const hash = text => createHash("sha256").update(text).digest("hex");
const scores = json("scores.json");
assert.equal(readFileSync(join(frozenPath, ".next/BUILD_ID"), "utf8").trim(), scores.buildId);
const forms = Object.keys(json("commitment.json").forms).concat(json("supplement.json").form);
const result = [];
for (const form of forms) {
  const questions = file(form, "questions.json");
  const seal = json(form, "seal.json");
  assert.equal(seal.applicationCommit, scores.candidate);
  assert.equal(hash(questions), seal.questionsSha256);
  const captures = file(form, "first-attempt.jsonl").trim().split("\n").map(JSON.parse);
  assert.equal(captures[0].buildId, scores.buildId);
  assert.equal(captures.at(-1).kind, "end");
  for (const question of JSON.parse(questions)) {
    const turns = [question.question, question.followUp].filter(Boolean);
    const model = describeProblem(turns);
    const { target, targetUnit, groups, unresolved, revisions, asksCalculation, explicitRequest, intervalRequest } = model;
    const roles = {};
    for (const audience of ["OWNER", "SHOP"]) {
      const captured = captures.find(x => x.kind === "reply" && x.audience === audience && x.domain === question.domain);
      const grade = scores.rows.find(x => x.source === "application" && x.audience === audience && x.domain === question.domain && x.group === form);
      assert.ok(captured && grade);
      const offline = resolveEngineeringRequest(turns, audience, "G");
      roles[audience] = {
        passed: grade.pass,
        judgment: grade.grade,
        answerDigest: grade.answerSha256,
        offlinePhysics: offline ? { status: offline.status, title: offline.title, detail: offline.detail, classification: offline.request?.classification ?? null, operations: offline.calculations.map(x => x.op) } : null,
        actualRuns: captured.runs.map(run => ({
          id: run.id, mode: run.trace?.mode ?? null, reason: run.trace?.reason ?? null,
          classification: run.trace?.request?.classification ?? null,
          operations: run.trace?.calculations?.map(x => ({ operation: x.op, operands: x.args ?? null, result: x.result ?? x.value ?? null, unit: x.unit ?? null })) ?? [],
        })),
      };
    }
    result.push({form,slot:question.domain,offlineRepresentation:{target:target??null,targetUnit:targetUnit??null,asksCalculation,explicitRequest,intervalRequest,groups,revisions,unresolved},roles});
  }
}
console.log(JSON.stringify({candidate:scores.candidate,buildId:scores.buildId,cases:result},(_k,v)=>typeof v==="number"&&!Number.isFinite(v)?String(v):v,2));
