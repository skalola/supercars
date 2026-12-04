import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const replay = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const seat = "Valve spring seat measured 270 N at 40 mm. ";

test("compares seat and open loads independently at their respective heights", () => {
  const result = replay(seat + "Open measured 610 N at 30 mm. Open spec 620 to 650 N at 30 mm. Seat spec 270 to 290 N at 40 mm.");
  assert.match(result.detail, /Seat load of 270 N is within/);
  assert.match(result.detail, /Open load is 10 N below/);
  assert.equal(result.showParts, undefined);
  assert.match(replay(seat, "Seat spec 40 mm @ 300 ± 10 N.").detail, /20 N below/);
  assert.match(replay(seat + "Seat spec minimum 260 N at 40 mm.").detail, /within/);
  assert.match(replay(seat + "Seat spec maximum 265 N at 40 mm.").detail, /5 N above/);
  assert.match(replay(seat + "Seat spec 270 N at 40 mm.").detail, /tolerance is needed/);
  assert.match(replay("Valve spring measured 1 lbf at 1 in. Spec 4 to 5 N at 25.4 mm.").detail, /within/);
});

test("requires compatible heights, stages, spring identity and unambiguous measurements", () => {
  for (const spec of [
    "Seat spec 260 to 290 N at 39 mm.", "Open spec 260 to 290 N at 40 mm.",
    "Seat spec 260 to 290 N at 40 mm of valve lift.", "Seat spec 260 psi at 40 mm.",
    "Spring #1 and spring #2 had different readings. Seat spec 260 to 290 N at 40 mm.",
    "Seat measured 290 N at 40 mm. Seat spec 260 to 290 N at 40 mm.",
    "Seat spec 260 to 280 N at 40 mm. Seat spec 290 to 300 N at 40 mm.",
    "Was the seat spec 260 to 290 N at 40 mm?",
  ]) assert.doesNotMatch(replay(seat + spec).detail, /within the supplied|below the supplied|above the supplied/, spec);
  for (const reading of ["1,270 N", "1/2 lbf", "<270 N", "about 270 N"]) {
    assert.doesNotMatch(replay(`Valve spring seat measured ${reading} at 40 mm. Seat spec 260 to 290 N at 40 mm.`).detail, /within the supplied|below the supplied|above the supplied/);
  }
  assert.equal(replay(seat + "The brake pedal goes to the floor.").urgency, "IMMEDIATE");
});

test("computes open height from net travel and keeps coil-bind clearance conditional", () => {
  const setup = "Valve spring installed height 46 mm. Net valve lift 12 mm. ";
  assert.match(replay(setup + "Coil-bind height 32.5 mm.").detail, /clearance to coil bind is 1.5 mm/);
  assert.match(replay(setup + "Coil-bind height 34 mm.").detail, /before running the engine/);
  assert.match(replay(setup).title, /34 mm/);
  assert.match(replay("Valve spring installed height 46 mm. Cam lobe lift 6 mm.").question!, /net valve lift/);
});
