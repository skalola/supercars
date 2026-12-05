import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const first = "Cylinder head bolt marked M10 x 1.25.";
const verdict = /designations match|threads are incompatible/i;

test("compares nominal thread diameter and pitch, independently of bolt length", () => {
  assert.match(reply(first).question ?? "", /specified for the block hole/);
  assert.match(reply(first, "M10 × 1.5").detail, /pitch differs/);
  assert.match(reply(first, "Block hole specified M12 x 1.25.").detail, /diameter differs/);
  assert.match(reply("Head bolt M10 x 1.25 x 95 and block hole M12 x 1.5.").detail, /diameter and pitch differ/);
  assert.match(reply(first, "Block hole specified M10 x 1.25.").title, /designations match/);
});

test("requires an unambiguous reported thread size for each role", () => {
  for (const turn of ["Could the block hole be M10 x 1.5?", "M10 x 1.5?", "Different hole. Block hole M10 x 1.5.",
    "Block hole M10 x 1.5 or M12 x 1.25.", "Block hole M10 x 1.5 and hole M10 x 1.25.",
    "Tap M10 x 1.25.", "A) Hole M10 x 1.25. B) Hole M10 x 1.5.", "13 mm wrench.", "Block hole M10 x 0."]) {
    assert.doesNotMatch(reply(first, turn).title, verdict, turn);
  }
  assert.doesNotMatch(reply("Head bolt M10 x 1.25? Is that the size?", "Block hole M10 x 1.5.").title, verdict);
});

test("separates cleaning from parent material damage and scopes bulletin applicability", () => {
  assert.match(reply("My replacement head bolt binds on the first turn.").detail, /starts by hand/);
  assert.match(reply("Can I use a tap to clean my head stud threads?").detail, /chaser.*tap removes metal/);
  const stripped = "Block threads came out on the head bolt. Can I just chase it?";
  assert.match(reply(stripped).question ?? "", /which engine and bolt position/i);
  assert.match(reply(stripped, "It's the 2AZ-FE.").detail, /covered by Toyota.*excludes the end holes.*block replacement/);
  assert.doesNotMatch(reply("Are all stripped head bolt holes on a Honda repairable?").detail, /Toyota|six insert/);
  assert.equal(reply(first + " My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(task => task.id === "A1.B.18");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 6);
});
