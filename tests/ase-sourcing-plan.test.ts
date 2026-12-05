import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { aseSourcingPlan } from "@/modules/benchmarking/domain/ase-sourcing-plan";

test("every original task has one sourcing decision and keeps its own evidence state", () => {
  const coverage = aseTaskCoverage();
  const tasks = coverage.topics.flatMap(topic => topic.tasks);
  // Renumbering or rewording existing skills requires checking the keyed decisions.
  const identity = tasks.map(task => [task.id, task.concept, task.skill]);
  assert.equal(createHash("sha256").update(JSON.stringify(identity)).digest("hex"),
    "1a736342f66407892f4c8bdf6b72474151aae7c8037ebf4c46f48b449bfcc2c2");
  const plan = aseSourcingPlan();
  const byId = new Map(plan.tasks.map(task => [task.id, task]));
  assert.equal(byId.size, tasks.length);
  assert.equal(plan.tasks.length, tasks.length);
  assert.equal(plan.partialCandidates, coverage.tasksWithCandidates);
  for (const task of tasks) {
    const row = byId.get(task.id)!;
    assert.equal(row.candidateId, task.evidence?.id ?? null);
    assert.equal(row.evidenceStatus, task.evidenceStatus);
    assert.ok(row.system && row.principles.length && row.decision.endsWith("?"), task.id);
  }
});

test("primary responsibilities partition tasks while shared measurement principles cross subjects", () => {
  const plan = aseSourcingPlan();
  assert.deepEqual(plan.tasks.map(task => task.sourcingOrder), plan.tasks.map((_, i) => i + 1));
  assert.equal(plan.batches.reduce((n, batch) => n + batch.unmappedPrimaryTasks, 0), plan.unmapped);
  assert.equal(plan.batches.reduce((n, batch) => n + batch.partialPrimaryTasks, 0), plan.partialCandidates);
  for (const batch of plan.batches) {
    const rows = plan.tasks.filter(row => row.batchPriority === batch.batchPriority);
    assert.equal(rows.length, batch.primaryTasks);
    assert.ok(rows.every(row => row.principles[0] === batch.principle));
    assert.ok(rows.slice(0, batch.unmappedPrimaryTasks).every(row => row.candidateId === null));
    assert.equal(batch.supportingTasks, plan.tasks.filter(row => row.principles.slice(1).includes(batch.principle)).length);
  }
  assert.equal(plan.batches[0].principle, "loaded-electrical-circuits");
  for (const id of ["A1.C.7", "A3.B.12", "A5.C.10"]) {
    assert.equal(plan.tasks.find(row => row.id === id)?.principles[0], "dimensional-measurement");
  }
});
