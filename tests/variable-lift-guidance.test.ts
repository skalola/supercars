import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const first = "Variable valve lift test. Same intake valve at the retainer. Low mode measured 4.2 mm.";
const result = /more peak travel|less peak travel|both requests produced the same peak/i;

test("compares physical travel on the same valve across lift requests", () => {
  assert.match(reply(first).question ?? "", /in high mode/);
  assert.match(reply(first, "8.7 mm").detail, /4.5 mm more/);
  assert.match(reply(first, "High mode measured 3.9 mm.").detail, /0.3 mm less/);
  assert.match(reply(first, "High profile measured 4.2 mm.").detail, /same peak.*duration/i);
  assert.match(reply(first.replace("4.2 mm", ".2 inches"), "High mode measured 6 mm.").detail, /0.92 mm more/);
  assert.match(reply(first.replace("Same intake", "Bank 1 cylinder 2 same intake"), "8.7 mm").detail, /4.5 mm more/);
});

test("rejects incompatible location, units, hypothetical readings and stale samples", () => {
  for (const addition of ["Different exhaust valve. High mode measured 8.7 mm.", "High mode measured 8.7 degrees.",
    "High mode measured 8 to 9 mm.", "Could high mode measure 8.7 mm?", "High mode measured 8.7 mm on the follower.",
    "Correction: high mode measured 8.7 mm.", "High mode measured 8.7 mm. High mode measured 9 mm.",
    "A) High mode measured 8.7 mm B) High mode measured 9 mm", "8.7 mm?"]) {
    assert.doesNotMatch(reply(first, addition).detail, result, addition);
  }
  assert.doesNotMatch(reply(first.replace("Same intake valve at the retainer.", "Same intake valve at the retainer?"), "High mode measured 8.7 mm.").detail, result);
  assert.doesNotMatch(reply(first.replace("retainer", "scan tool"), "High mode measured 8.7 mm.").detail, result);
});

test("uses evidence specific to the lift mechanism and preserves existing routes", () => {
  assert.match(reply("VTEC didn't kick in.").detail, /load and other enabling conditions/);
  const pressure = reply("VTEC is commanded on.", "The pressure switch changed.");
  assert.match(pressure.detail, /switch cannot measure locking-pin movement/);
  assert.match(pressure.question ?? "", /coupling or valve travel/);
  assert.match(reply("Valvetronic position matches.").detail, /intermediate lever.*separate check/);
  assert.match(reply("Audi valvelift profiles have the same lift.").detail, /different opening duration/);
  assert.match(reply("How does MultiAir control intake valve lift?").detail, /hydraulic chamber/);
  assert.match(reply("VTEC cam lobe height 42 mm and base circle diameter 35 mm.").title, /7 mm/);
  assert.equal(reply(first + " My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(group => group.tasks).find(task => task.id === "A1.B.17");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 7);
});
