import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const head = "Cylinder head deck flatness. ";

test("compares measured paths with the supplied maximum at the same span", () => {
  assert.match(reply(head + "Gap .04 mm; gap .09 mm; flatness limit .06 mm.").detail, /0.03 mm above/);
  assert.match(reply(head + "Largest gap .002 inch.", "Flatness limit .0508 mm.").detail, /within the supplied limit/);
  assert.match(reply(head + "Gap .08 mm over 100 mm. Flatness limit .06 mm per 100 mm.").detail, /0.02 mm above/);
  assert.match(reply(head + "Largest gap .10 mm. Correction: largest gap .04 mm. Flatness limit .06 mm.").detail, /within the supplied limit/);
  assert.match(reply(head + "A .08 mm blade passes. Flatness limit .09 mm.").detail, /lower bound/);
});

test("competing surfaces, spans and suggested limits cannot establish a head result", () => {
  for (const statement of [
    "Full-length gap .1 mm. Local limit .04 mm over 100 mm.", "Crosswise gap .1 mm. Longitudinal limit .04 mm.",
    "Gap .1 mm. Block deck limit .04 mm.", "Gap .1 mm. Is the flatness limit .04 mm?",
    "Gap .09 to .11 mm. Flatness limit .04 mm.", "Gap .09 mm. A) Flatness limit .04 mm B) Flatness limit .05 mm",
    "Gap .09 mm. Roughness limit 30 Ra.", "Gap .09 mm. Flatness limit .04 mm. Flatness limit .05 mm.",
  ]) assert.doesNotMatch(reply(head + statement).detail, /above the supplied limit|within the supplied limit/, statement);
});

test("finish, erosion and machining remain separate from a deck gap measurement", () => {
  const finish = reply("The cylinder head is flat. Can I use the MLS gasket with this surface finish?");
  assert.match(finish.detail, /profilometer/);
  assert.match(finish.detail, /units/);
  const trace = reply("Cylinder head roughness measured Ra 40 microinches. Gasket maximum Ra 0.9 µm.");
  assert.match(trace.detail, /1.016 µm exceeds the supplied upper limit of 0.9 µm/);
  assert.doesNotMatch(reply("Cylinder head Ra 1.2 µm. Maximum Rz 3 µm.").detail, /meets the supplied/);
  assert.doesNotMatch(reply("Cylinder head Ra 1.2. Maximum Ra 3.").detail, /meets the supplied/);
  const scored = reply(head + "Largest gap .03 mm. Flatness limit .06 mm. A scratch crosses the sealing land.");
  assert.match(scored.detail, /within the supplied limit/);
  assert.match(scored.detail, /leak path/);
  assert.ok(scored.sources.length >= 2);
  assert.match(reply("Can we resurface this warped cylinder head?").detail, /machining is permitted/);
  assert.equal(scored.showParts, undefined);
});

test("casting diagnosis requires a localized test and preserves urgent symptoms", () => {
  const bench = "We bench pressure tested the cylinder head.";
  assert.match(reply(bench, "Bubbles came from the casting wall.").detail, /leak path at the casting/);
  assert.match(reply(bench, "Bubbles came from the test plate.").detail, /correcting the fixture seal/);
  assert.match(reply(bench + " It held pressure.").detail, /under those test conditions/);
  assert.doesNotMatch(reply(bench + " It never held pressure.").detail, /no detected leak/);
  for (const report of ["Could bubbles come from the casting wall?", "No bubbles came from the casting wall.",
    "If bubbles came from the casting wall, would that prove a crack?", "Pressure fell."]) {
    assert.doesNotMatch(reply(bench, report).detail, /locate a leak path at the casting/);
  }
  assert.doesNotMatch(reply("Cylinder head pressure test on-car. Bubbles came from the reservoir.").detail, /locate a leak path at the casting/);
  assert.equal(reply(head + "My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(section => section.tasks).find(task => task.id === "A1.B.2");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 4);
});
