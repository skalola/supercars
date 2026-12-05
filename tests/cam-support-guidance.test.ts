import test from "node:test";
import assert from "node:assert/strict";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const measured = "Intake camshaft on V-blocks. Journal TIR measured .08 mm.";
const comparison = /(?:above|within) the supplied maximum/;

test("uses the journal TIR and the matching shaft limit across inspection turns", () => {
  assert.match(reply(measured).question ?? "", /what runout limit/i);
  assert.match(reply(measured, "Maximum intake camshaft runout .05 mm.").detail, /0.03 mm above/);
  assert.match(reply(measured, ".05 mm").detail, /0.03 mm above/);
  assert.match(reply(measured, "Runout limit .08 mm.").detail, /within the supplied maximum/);
  assert.match(reply("Camshaft on V-blocks measured .002 inch TIR. Runout limit .05 mm.").detail, /0.0008 mm above/);
  assert.match(reply("Camshaft journal on V-blocks. Indicator swept from -.02 to +.04 mm over one full turn. Runout limit .05 mm.").detail, /0.06 mm TIR, 0.01 mm above/);
});

test("keeps inspections, suggested answers, units and shaft identity separate", () => {
  for (const evidence of ["Maximum exhaust camshaft runout .05 mm.", "Is the runout limit .05 mm?",
    "Sprocket runout limit .05 mm.", "End play limit .05 mm.", "The runout limit might be .05 mm.",
    "A) Runout limit .05 mm B) Runout limit .10 mm", "Runout limit .05 mm. Runout limit .08 mm.",
    "Correction: unknown TIR. Runout limit .05 mm.", ".05 mm?"]) {
    assert.doesNotMatch(reply(measured, evidence).detail, comparison, evidence);
  }
  for (const observation of ["Camshaft without V-blocks. Journal TIR .08 mm.", "Camshaft on V-blocks. Axial TIR .08 mm.",
    "Camshaft journal on V-blocks. Indicator swept from -.02 to +.04 mm over half a turn.",
    "Camshaft on V-blocks. TIR measured .08 mm/in.", "Camshaft on V-blocks. TIR .06 mm to .08 mm."]) {
    assert.doesNotMatch(reply(observation + " Runout limit .05 mm.").detail, comparison, observation);
  }
});

test("interprets cap placement, local clearance and axial travel independently", () => {
  assert.match(reply("How do I check if I have a bent cam?").detail, /full turn/);
  assert.match(reply("My cam won't spin after assembly.").detail, /original position/);
  assert.match(reply("How do I check camshaft alignment?").question ?? "", /timing marks/);
  assert.match(reply("The camshaft binds after I tighten the cam caps.").detail, /original position and direction/);
  assert.match(reply("Can I fit a donor cam bearing cap?").detail, /matched set/);
  assert.match(reply("Camshaft journal clearance is fine but the cam binds.").detail, /common axis/);
  assert.match(reply("The camshaft runout is within spec but the camshaft binds.").detail, /localize the drag/);
  for (const observation of ["Camshaft runout is not within spec but it binds.",
    "Camshaft oil clearance is within spec but the camshaft binds.", "If the camshaft runout is within spec but it binds?"]) {
    assert.doesNotMatch(reply(observation).detail, /with a satisfactory shaft check/i);
  }
  assert.match(reply("Camshaft end play is fine. Is the cam tunnel aligned?").detail, /axial travel/);
  assert.doesNotMatch(reply("Dash cam support came loose.").detail, /common axis/);
  assert.equal(reply(measured + " My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(section => section.tasks).find(task => task.id === "A1.B.13");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 5);
});
