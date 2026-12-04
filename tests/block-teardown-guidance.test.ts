import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const start = "How should I organize the parts during engine block teardown?";
const lost = "My rod caps got mixed up.";
const hold = /hold assembly/i;

test("keeps identity unresolved until records identify both position and direction", () => {
  assert.match(reply(start, lost).detail, hold);
  const size = "Both have the same factory stamp.";
  assert.match(reply(start, lost, size).detail, /hold assembly.*size class/i);
  assert.match(reply(lost, "The photo shows the cylinder number.").detail, hold);
  assert.match(reply(lost, "The photo shows the cylinder. No idea about direction.").detail, hold);
  assert.match(reply(lost, "What if the photo shows the cylinder and orientation?").detail, hold);
  assert.doesNotMatch(reply(lost, "The teardown photo shows the cylinder and orientation.").detail, hold);
  assert.doesNotMatch(reply("My rod caps were never mixed up. What should I mark?").detail, hold);
});

test("distinguishes fracture-face registration, saddle geometry and oil-feed alignment", () => {
  assert.match(reply("Can I smooth a fracture-split rod cap?").detail, /removes features that locate/i);
  assert.match(reply("Are main bearing caps interchangeable?").detail, /bored in position/i);
  assert.match(reply(start, "The old bearing shells.", "The tang fits.").detail, /oil hole aligns/i);
  assert.match(reply("What direction should I mark on the pistons before removal?").detail, /cylinder number.*front/i);
  assert.doesNotMatch(reply("Why do pistons change direction at TDC?").title, /Record piston/);
  assert.doesNotMatch(reply("Piston slap at the same RPM.").title, /Record piston/);
  assert.doesNotMatch(reply(lost, "My tire is flat.", "The factory stamp matches.").detail, /big-end size class/);
  assert.equal(reply(start, "Now I smell raw gas.").urgency, "IMMEDIATE");
});

test("indexes block teardown sources and retains installed clearance as a distinct check", () => {
  const task = aseTaskCoverage().topics.flatMap(t => t.tasks).find(t => t.id === "A1.C.2");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 8);
});
