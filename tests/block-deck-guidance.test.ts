import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const measured = "Block deck measured gap 0.09 mm.";
const verdict = /above the supplied limit|within the supplied limit/;

test("compares the block deck on matching paths and updates a corrected measurement", () => {
  assert.match(reply(measured, "Block flatness limit 0.05 mm.").detail, /0.04 mm above/);
  assert.match(reply("Block deck gap .002 inch over 100 mm. Limit .0508 mm per 100 mm.").detail, /within the supplied limit/);
  assert.match(reply(measured, "Correction: gap .03 mm. Flatness limit .05 mm.").detail, /largest reported gap is 0.03 mm, within/);
  assert.match(reply("How do I inspect the block deck?").detail, /all prescribed straightedge paths/);
  assert.match(reply("A .08 mm feeler blade fits on the block deck.").detail, /lower bound/);
});

test("withholds a block verdict for an unverified limit, surface, direction or span", () => {
  for (const limit of ["Cylinder head flatness limit .05 mm.", "Is the flatness limit .05 mm?",
    "Crosswise limit .05 mm.", "Flatness limit .05 mm over 100 mm.", "Flatness limit about .05 mm."]) {
    assert.doesNotMatch(reply(measured, limit).detail, verdict, limit);
  }
});

test("distinguishes a sealing defect, a machining decision and evidence of a casting leak", () => {
  assert.match(reply("The block deck is flat but a groove crosses a coolant passage.").detail, /depth relative to adjacent sound metal/);
  assert.match(reply("Can I machine this warped engine block?").detail, /combined removal from the head and block/);
  assert.match(reply("Pock marks on the cylinder block deck. Is it porous?").detail, /tracer dye and a borescope/);
  assert.match(reply("Oil in the coolant. Could this be internal block porosity?").detail, /oil cooler/);
  assert.match(reply("Coolant residue on the block wall. Is it cracked?").detail, /first fresh wet point/);
});

test("preserves unrelated and urgent routes, keeps evidence traceable", () => {
  assert.doesNotMatch(reply(measured, "My tire is flat.").title, /block deck/);
  assert.equal(reply(measured, "My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(section => section.tasks).find(task => task.id === "A1.C.3");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 6);
  assert.match(reply(measured).sources[0].href, /nhtsa.gov/);
});
