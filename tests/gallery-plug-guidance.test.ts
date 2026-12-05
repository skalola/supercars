import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const first = "The cylinder head cup plug is wet.";
const feed = "Checking the head oil feed orifice.";

test("follows the escaping fluid and keeps plug repairs scoped to the casting", () => {
  assert.match(reply(first).question ?? "", /oil or coolant/);
  assert.match(reply(first, "Coolant first beads at the plug rim.").detail, /pitting.*sealing land/i);
  assert.match(reply(first, "Engine oil runs down from above.").detail, /track down from a cover/);
  assert.match(reply("Cylinder head oil gallery plug has oil on its face.").title, /first wet point/);
  assert.match(reply("Gen 5 DD15 coolant leak from an exhaust-side head cup plug. Can I tap it?").detail, /24CSA-16/);
  assert.doesNotMatch(reply("DD15 rear block oil gallery plug: can I tap it?").detail, /24CSA-16/);
  assert.match(reply("My rocker shaft end plug is missing.").detail, /escape inside/);
});

test("compares oil feed observations without turning a hypothetical into a finding", () => {
  const lower = "Block pressure is within spec.";
  const upper = "Pressure at the head is near zero.";
  assert.match(reply(feed, lower + " " + upper).title, /between the block and the head/);
  assert.match(reply(feed, "Block pressure is below spec too.").title, /supply first/);
  assert.match(reply(feed, "Block pressure is below spec too.").question ?? "", /temperature and RPM/);
  for (const report of ["If block pressure is below spec?", "Block pressure is not below spec.",
    "Block pressure is below spec. Correction: block pressure is within spec.",
    "Block pressure is within spec. A) Pressure at the head is near zero. B) It's fine."]) {
    assert.doesNotMatch(reply(feed, report).title, /supply first|between the block and the head/, report);
  }
  assert.match(reply("Can I seal a head oil feed orifice?").detail, /must remain open/);
});

test("preserves urgent warnings and unrelated searches, and indexes the task evidence", () => {
  assert.equal(reply(first + " My red oil light is on.").urgency, "IMMEDIATE");
  for (const turns of [["My spark plug is wet."], [first, "My tire valve is leaking."], ["My transmission cup plug is leaking."]]) {
    assert.doesNotMatch(reply(...turns).detail, /plug joint|water-jacket cup plug|rocker shaft/);
  }
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(task => task.id === "A1.B.19");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 7);
});
