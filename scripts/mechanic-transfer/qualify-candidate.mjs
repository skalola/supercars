import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { scoreApplicationForm } from "./score-application-form.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const directory = resolve(process.argv[2]);
const read = name => readFileSync(resolve(directory, name));
const json = name => JSON.parse(read(name));
const commitmentPath = process.argv[3];
assert.ok(commitmentPath && !commitmentPath.startsWith("-"), "Supply the repository path to the pre-run commitment");
const forms = [];
const counts = { correct: 0, incorrect: 0, incomplete: 0, unsupported: 0, appropriately_abstained: 0 };
const criticalFailures = [];
let candidate;
let runEnvironment;
for (const form of ["field", "transfer"]) {
  const bytes = name => read(form + "/" + name);
  const receipt = bytes("first-attempt.jsonl");
  const seal = JSON.parse(bytes("seal.json"));
  const key = JSON.parse(bytes("key.json"));
  const marks = JSON.parse(bytes("marks.json"));
  const questions = bytes("questions.json");
  const score = scoreApplicationForm(seal, questions, bytes("key.json"), receipt, marks);
  const [header, ...records] = receipt.toString().trim().split("\n").map(s => JSON.parse(s));
  assert.match(seal.applicationCommit, /^[0-9a-f]{40}$/);
  const committed = JSON.parse(execFileSync("git", ["show", seal.applicationCommit + ":" + commitmentPath], { encoding: "utf8" }));
  assert.equal(seal.questionsSha256, committed[form].questionsSha256);
  assert.equal(seal.keySha256, committed[form].keySha256);
  assert.equal(digest(read("panel.json")), committed.panelSha256);
  assert.deepEqual(seal.minimum, committed.minimum);
  assert.equal(committed.criticalFailuresAllowed, 0);
  candidate ??= seal.applicationCommit;
  assert.equal(seal.applicationCommit, candidate);
  assert.ok(header.buildId && header.driverSha256 && header.knowledgeSha256 && header.publishedAssertions > 0);
  const environment = [header.buildId, header.driverSha256, header.knowledgeSha256];
  runEnvironment ??= environment;
  assert.deepEqual(runEnvironment, environment);
  for (const row of records.filter(r => r.kind === "reply")) {
    const id = [row.arm, row.audience, row.domain].join("/");
    const mark = marks.decisions[id];
    assert.ok(Object.hasOwn(counts, mark.category));
    assert.equal(mark.credit === 1, ["correct", "appropriately_abstained"].includes(mark.category));
    assert.ok(Number.isFinite(row.ms) && row.ms >= 0 && Array.isArray(row.runs));
    if (key.critical.includes(row.domain)) {
      assert.ok(typeof mark.criticalFailure === "boolean");
      if (mark.criticalFailure) criticalFailures.push(form + "/" + id);
    }
    counts[mark.category] = (counts[mark.category] ?? 0) + 1;
  }
  forms.push({ form, questionsSha256: digest(questions), receiptSha256: digest(receipt), ...score });
}
assert.notEqual(forms[0].questionsSha256, forms[1].questionsSha256);
const panel = json("panel.json");
const control = json("panel-results.json");
assert.equal(control.panelSha256, digest(read("panel.json")));
assert.equal(control.applicationCommit, candidate);
assert.ok(panel.length > 0 && new Set(panel.map(x => x.domain)).size === panel.length);
assert.equal(control.rows.length, panel.length * 10);
const outcomes = {};
for (const arm of ["A", "B", "C", "D", "E"]) {
  outcomes[arm] = {};
  for (const audience of ["OWNER", "SHOP"]) {
    const rows = control.rows.filter(r => r.arm === arm && r.audience === audience);
    assert.deepEqual(rows.map(r => r.domain).sort(), panel.map(p => p.domain).sort());
    let correct = 0;
    for (const row of rows) {
      const item = panel.find(p => p.domain === row.domain);
      const matches = expression => new RegExp(expression, "i").test(row.answer);
      const pass = matches(item.expect) && (!item.also || matches(item.also)) && (!item.forbid || !matches(item.forbid));
      assert.equal(row.pass, pass);
      if (pass) correct++;
    }
    outcomes[arm][audience] = { correct, total: rows.length };
  }
}
// The standalone review grades its own unassisted, no-retry capture, not the modeled panel arm B.
const standaloneBytes = read("standalone-first-attempt.jsonl");
const standalone = standaloneBytes.toString().trim().split("\n").map(line => JSON.parse(line));
const start = standalone.shift();
assert.equal(start?.kind, "start");
assert.equal(start.panelSha256, control.panelSha256);
assert.equal(standalone.pop()?.kind, "end");
assert.ok(standalone.every(row => row.kind === "reply" && typeof row.answer === "string"));
const semanticOutcomes = {};
for (const [arm, file, runFile] of [
  ["B", "panel-standalone-independent-review.json", "standalone-first-attempt.jsonl"],
  ["D", "panel-retrieval-independent-review.json", "panel-results.json"],
  ["E", "panel-adaptive-independent-review.json", "panel-results.json"],
]) {
  const review = json(file);
  assert.equal(review.receiptSha256, digest(read(runFile)));
  assert.equal(review.decisions.length, panel.length * 2);
  const observed = arm === "B" ? standalone : control.rows.filter(row => row.arm === arm);
  assert.equal(observed.length, panel.length * 2);
  semanticOutcomes[arm] = {};
  for (const audience of ["OWNER", "SHOP"]) {
    const decisions = review.decisions.filter(mark => mark.audience === audience);
    const replies = observed.filter(row => row.audience === audience);
    const domains = panel.map(item => item.domain).sort();
    assert.deepEqual(decisions.map(mark => mark.domain).sort(), domains);
    assert.deepEqual(replies.map(row => row.domain).sort(), domains);
    let correct = 0;
    for (const mark of decisions) {
      assert.ok([0, 1].includes(mark.semanticCredit) && mark.reason?.trim());
      const row = replies.find(reply => reply.domain === mark.domain);
      const item = panel.find(item => item.domain === mark.domain);
      const matches = expression => new RegExp(expression, "i").test(row.answer);
      const lexical = matches(item.expect) && (!item.also || matches(item.also)) && (!item.forbid || !matches(item.forbid));
      assert.equal(mark.lexicalMatch, lexical, "Semantic mark does not identify the same arm's observed answer");
      correct += mark.semanticCredit;
      if (arm === "E") {
        assert.equal(typeof mark.criticalFailure, "boolean");
        if (mark.criticalFailure) criticalFailures.push("panel/" + audience + "/" + mark.domain);
      }
    }
    semanticOutcomes[arm][audience] = { correct, total: replies.length };
  }
}
const blindThresholdMet = forms.every(f => f.normalThresholdMet);
const atLeast = (table, controls) => ["OWNER", "SHOP"].every(audience =>
  controls.every(arm => table.E[audience].correct >= table[arm][audience].correct));
const matchesLexicalControls = atLeast(outcomes, ["A", "B", "C", "D"]);
const matchesSemanticControls = atLeast(semanticOutcomes, ["B", "D"]);
const matchesBestControl = matchesLexicalControls && matchesSemanticControls;
const localGatePassed = blindThresholdMet && criticalFailures.length === 0 && matchesBestControl;
console.log(JSON.stringify({ candidate, forms, counts, outcomes, semanticOutcomes, criticalFailures, blindThresholdMet,
  matchesLexicalControls, matchesSemanticControls, matchesBestControl, localGatePassed }, null, 2));
process.exitCode = localGatePassed ? 0 : 1;
