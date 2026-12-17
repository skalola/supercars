import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { examPrompt, qualifiedVoltageOption, runAseDevelopmentBaseline, selectedExamOption } from "@/modules/benchmarking/domain/ase-exam-baseline";

const edition = readFileSync("examples/mechanic-training/ase-development-v1.json", "utf8");

test("the 2026 task locators and scored weights cover each subject and the nested emissions sections", () => {
  const map = aseTaskCoverage();
  const rows = map.topics.flatMap(section => section.tasks);
  assert.equal(new Set(rows.map(task => task.id)).size, 569);
  assert.equal(map.taskCount, rows.length);
  assert.equal(rows.filter(task => task.evidence).length, map.tasksWithCandidates);
  for (const [i, [count, weight]] of [[78,45],[63,45],[86,40],[81,40],[68,45],[52,50],[74,50],[67,50]].entries()) {
    const topics = map.topics.filter(topic => topic.section.startsWith(`A${i + 1}.`));
    assert.equal(topics.flatMap(topic => topic.tasks).length, count);
    assert.equal(topics.reduce((sum, topic) => sum + topic.scoredItems, 0), weight);
  }
  assert.deepEqual(map.topics.filter(topic => topic.section.startsWith("A8.D")).map(topic => topic.tasks.length), [2,3,4,3]);
});

test("exam scoring uses explicit unambiguous answers and keeps the key out of the prompt", () => {
  const item = { stem: "Which reading?", choices: ["0.4 V", "4 V", "40 V", "400 V"] as [string, string, string, string],
    answer: "A", rationale: "A private explanation." };
  assert.ok(!examPrompt(item).includes(item.rationale));
  const alternateKey = { ...item, answer: "D", rationale: "A different private rationale." };
  assert.equal(examPrompt(item), examPrompt(alternateKey));
  for (const reply of ["A", "Answer: A", "A) 0.4 V", "0.4 V"]) assert.equal(selectedExamOption(reply, item.choices), "A");
  for (const reply of ["A or B", "A\nB", "A battery supplies electrical energy.", "Is it 0.4 V?"]) {
    assert.equal(selectedExamOption(reply, item.choices), null);
  }
  assert.equal(selectedExamOption("Answer: C", item.choices), "C");
});

test("the development baseline includes unanswered items and keeps untested subjects unscored", () => {
  const items = JSON.parse(edition);
  const run = runAseDevelopmentBaseline(JSON.stringify([items[0]]));
  assert.equal(run.subjects[0].questions, 1);
  assert.equal(run.subjects[0].percent, run.results[0].outcome === "CORRECT" ? 100 : 0);
  assert.equal(run.subjects[1].percent, null);
  assert.throws(() => runAseDevelopmentBaseline(JSON.stringify([items[0], items[0]])), /duplicate/);
  assert.throws(() => runAseDevelopmentBaseline(JSON.stringify([{ ...items[0], task: "A8.Z.999" }])), /Invalid task/);
  const map = aseTaskCoverage();
  assert.deepEqual(new Set(items.map((item: { task: string }) => item.task.slice(0, item.task.lastIndexOf(".")))),
    new Set(map.topics.map(topic => topic.section)));
});

test("conditional arithmetic is visible without becoming an unconditional selection", () => {
  const choices: [string, string, string, string] = ["0.2 V", "0.5 V", "0.7 V", "-0.7 V"];
  assert.equal(qualifiedVoltageOption(["Reported difference: -0.7 V"], choices), "D");
  assert.equal(selectedExamOption("Reported difference: -0.7 V", choices), null);
  assert.equal(qualifiedVoltageOption(["Could this be 0.7 V?"], choices), null);
  assert.equal(qualifiedVoltageOption(["Reported difference: 0.7 V", "Other reading"], choices), null);
  assert.equal(qualifiedVoltageOption(["Reported difference: 0.7 V"], ["Feed side", "Output side", "0.7 V", "Return side"]), null);
});
