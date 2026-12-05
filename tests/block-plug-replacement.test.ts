import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const core = "How do I replace a core plug in my engine block?";
const toyota = "2012 Corolla 2ZR-FE. Replacing the leaking rear block oil galley plug using T-SB-0280-17.";
const verdict = /exceeds the bulletin|meets the bulletin/i;

test("starts with circuit and design, then follows a reported press-fit cup", () => {
  assert.match(reply(core).question ?? "", /coolant.*oil/i);
  const g = reply(core, "Press-fit cup in the water jacket.");
  assert.match(g.detail, /inside bottom/i);
  assert.match(g.detail, /square/i);
  assert.equal(g.showParts, undefined);
});

test("checks a damaged bore before choosing a plug or adding sealant", () => {
  assert.match(reply(core, "The bore is gouged. Can I just use more sealant?").detail, /specified oversize|approved bore repair/i);
});

test("keeps a press-fit recess separate from threaded plug projection", () => {
  const g = reply("How deep should I install the pressed rear block oil gallery cup plug?");
  assert.match(g.detail, /recess/i);
  assert.match(g.detail, /(?:machined|casting) face/i);
  assert.doesNotMatch(g.detail, /exceeds the bulletin|use 1 mm for/i);
});

test("selects the height of the worst point for a matched Toyota repair", () => {
  const answer = reply(toyota, "Heights above the boss: 0.5, 0.6, 1.2, 0.5 mm.");
  assert.match(answer.detail, /1.2 mm exceeds the bulletin/i);
  assert.match(reply(toyota, "Heights above the boss: 1, 1, 1, 1 mm.").detail, /meets the bulletin/i);
});

test("withholds a verdict on incomplete, guessed, conflicting or differently scoped measurements", () => {
  for (const heights of ["Heights above the boss: 0.5, 0.6 mm.", "Maybe the heights above the boss: 0.5, 0.6, 1.2, 0.5 mm.",
    "Recess below the face: 0.5, 0.6, 1.2, 0.5 mm.", "Heights above the boss: 0.5, 0.6, 1.2, 0.5 mm?",
    "Different engine. Heights above the boss: 0.5, 0.6, 1.2, 0.5 mm."]) {
    assert.doesNotMatch(reply(toyota, heights).detail, verdict, heights);
  }
  assert.doesNotMatch(reply("2019 Corolla rear block oil gallery plug replacement.", "Heights above the boss: 2, 2, 2, 2 mm.").detail, verdict);
});

test("removal debris and temporary barriers are accounted for before closing the gallery", () => {
  assert.match(reply(toyota, "What about the chips from tapping?").detail, /temporary.*(?:barrier|plug)/i);
  assert.match(reply(toyota, "What about the chips from tapping?").detail, /remove|recover/i);
});

test("directs post-repair checks to the circuit that was opened", () => {
  assert.match(reply(core, "Coolant plug. How do I check for leaks after installation?").detail, /cooling.system pressure test/i);
  assert.match(reply("After replacing my block oil gallery plug how do I verify the repair?").detail, /oil pressure|oil delivery/i);
});

test("keeps the existing Detroit repair restriction, head diagnostics, unrelated and urgent reports", () => {
  assert.match(reply("Can I drill and tap the DD15 rear block oil gallery cup plug?").detail, /prohibits drilling/i);
  assert.match(reply("The cylinder head cup plug is wet.", "Coolant first beads at the plug rim.").detail, /pitting/i);
  assert.doesNotMatch(reply(core, "My spark plug threads are stripped.").detail, /inside bottom|coolant passage/i);
  assert.equal(reply(core, "The red oil pressure light is on while driving.").urgency, "IMMEDIATE");
});

test("accounts for the old plug before closing the jacket and selects sealant by application", () => {
  assert.match(reply(core, "The old plug fell into the water jacket.").detail, /locate and retrieve/i);
  assert.match(reply(core, "Should I add sealant?").detail, /prepared press-fit bore/i);
});

test("checks one complete measurement packet supplied with the vehicle or as a correction", () => {
  const high = "Heights above the boss: 0.5, 0.6, 1.2, 0.5 mm.";
  assert.match(reply(toyota + " " + high).detail, /1.2 mm exceeds the bulletin/i);
  assert.match(reply(toyota, high, "Correction: heights above the boss: 0.5, 0.6, 0.9, 0.5 mm.").detail, /0.9 mm meets the bulletin/i);
  assert.doesNotMatch(reply(toyota + " " + high + " Those were estimates.").detail, verdict);
});
