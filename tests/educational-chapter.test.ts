import assert from "node:assert/strict";
import test from "node:test";
import chapter from "../examples/engineering-chapters/basic-motor-control-meters.json";
import feedback from "../examples/engineering-chapters/model-process-control-feedback.json";
import { prepareEducationalChapter } from "@/modules/benchmarking/domain/educational-chapter";

test("each supported decision points to specific attributed and bounded chapter prose", () => {
  const { coverage, chapter: normalized } = prepareEducationalChapter(chapter);
  assert.equal(normalized.claims.length, 4);
  assert.equal(coverage.tasks.length, 12);
  assert.deepEqual([...coverage.primaryGapsWithChapterSupport].sort(), [
    "A1.E.6", "A2.A.21", "A6.A.10", "A6.A.5", "A6.A.8", "A6.B.7", "A8.A.20", "A8.A.23", "A8.E.7",
  ]);
  assert.equal(coverage.primaryGapsWithoutChapterSupport.length, 33);
  assert.ok(coverage.primaryGapsWithoutChapterSupport.includes("A8.B.4"));
  assert.deepEqual(coverage.tasks.find(task => task.id === "A6.A.10")?.claims, ["removed-fuse-continuity"]);
  assert.equal(coverage.tasks.filter(task => task.existingCandidate).length, 3);
});

test("only the registered adaptation can be imported, including its rights and mappings", () => {
  for (const override of [
    { revision: "unregistered" }, { attribution: "Changed author" }, { license: "CC BY-NC" },
    { exclusions: "" }, { url: "https://example.com/" }, { claims: [] }, { supersedes: "unknown" },
    { claims: [{ ...chapter.claims[0], taskIds: ["A8.B.4"] }, ...chapter.claims.slice(1)] },
    { claims: [{ ...chapter.claims[0], statement: "Changed conclusion" }, ...chapter.claims.slice(1)] },
  ]) assert.throws(() => prepareEducationalChapter({ ...chapter, ...override }));
});

test("feedback evidence contributes only to the mapped decisions and holds rear levelling out", () => {
  const { coverage, chapter } = prepareEducationalChapter(feedback);
  assert.equal(chapter.claims.length, 4);
  assert.equal(coverage.primaryGapsWithChapterSupport.length, 23);
  assert.equal(coverage.primaryGapsWithoutChapterSupport.length, 49);
  assert.ok(coverage.primaryGapsWithoutChapterSupport.includes("A4.B.27"));
  assert.deepEqual(coverage.tasks.find(task => task.id === "A7.C.19")?.claims, ["shared-sensor-dependence"]);
  assert.throws(() => prepareEducationalChapter({ ...feedback, edition: "different publisher edition" }));
});
