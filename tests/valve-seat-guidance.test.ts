import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const measured = "Intake valve seat width measured 1.5 mm.";
const compared = /above the supplied maximum|below the supplied minimum|within the supplied range/i;

test("compares seat widths at each location against the matching valve specification", () => {
  assert.match(reply(measured, "Intake width spec 1.1 to 1.3 mm.").detail, /0.2 mm above/);
  assert.match(reply("Valve seat width measured .05 inches. Width spec 1.27 to 1.4 mm.").detail, /within the supplied range/);
  const result = reply(measured + " Width measured 0.9 mm. Seat width spec 1.0 to 1.3 mm.").detail;
  assert.match(result, /0.1 mm below/);
  assert.match(result, /0.2 mm above/);
  assert.match(reply(measured, "Correction: width measured 1.1 mm. Width spec 1.0 to 1.2 mm.").detail, /within the supplied range/);
});

test("avoids conclusions from mismatched, ambiguous or proposed seat measurements", () => {
  for (const follow of ["Exhaust width spec 1.1 to 1.2 mm.", "Is the width spec 1.1 to 1.2 mm?",
    "Width spec maybe 1.1 to 1.2 mm.", "Seat diameter range 1.1 to 1.2 mm.", "Width spec 1.1 to 1.2 mm or 1.8 mm.",
    "Guide range 1.1 to 1.2 mm.", "Piston ring width range 1.1 to 1.2 mm.", "Width spec 1.3 to 1.1 mm.", "Another valve width spec 1.1 to 1.2 mm.",
    "A) Width spec 1.1 to 1.2 mm B) Width spec 1.3 to 1.5 mm"]) {
    assert.doesNotMatch(reply(measured, follow).detail, compared, follow);
  }
  assert.doesNotMatch(reply("Cylinder 1 " + measured, "Cylinder 2 width spec 1.1 to 1.2 mm.").detail, compared);
  assert.doesNotMatch(reply("Valve seat width measured 1/2 mm. Width range 1.0 to 1.3 mm.").detail, compared);
});

test("distinguishes contact location, alignment, interference and sealing", () => {
  assert.match(reply("Exhaust valve seat contact at the outer edge.").detail, /inward toward the stem/);
  assert.match(reply("Intake valve seat contact toward the stem.").detail, /outward toward the margin/);
  const broken = reply("Valve seat dye pattern is not continuous.");
  assert.match(broken.detail, /runout relative to the guide/);
  assert.doesNotMatch(broken.detail, /Even a continuous/);
  assert.match(reply("Can I lap an uneven valve seat?").detail, /Lapping cannot establish seat-to-guide alignment/);
  const continuous = reply("Valve seat pattern is continuous all around.");
  assert.match(continuous.detail, /port vacuum/);
  assert.ok(continuous.sources.length);
  assert.match(reply("Narrow dye line on an interference-angle valve seat.").detail, /machined seating surface/);
  assert.equal(reply(measured + " My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  assert.doesNotMatch(reply("The check valve seat pattern on my compressor looks uneven.").detail, /seat runout relative to the guide/);
  const task = aseTaskCoverage().topics.flatMap(section => section.tasks).find(task => task.id === "A1.B.3");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 4);
});
