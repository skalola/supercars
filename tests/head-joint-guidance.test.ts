import assert from "node:assert/strict";
import test from "node:test";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const answer = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const report = "Head bolt diameter inspection. Point A 11.12 mm. Point B 10.96 mm.";
const comparison = /below the supplied minimum|both points meet/i;

test("compares both prescribed head bolt locations to the supplied minimum", () => {
  assert.match(answer(report).question ?? "", /what minimum diameter/i);
  assert.match(answer(report, "11.00 mm").detail, /point B measures 10.96 mm, 0.04 mm below/i);
  assert.match(answer(report, "Minimum diameter 10.96 mm.").detail, /both points meet/i);
  assert.match(answer("Head bolt point A 0.4 inch; point B 10.2 mm; minimum diameter 10.19 mm.").detail, /Point A measures 10.16 mm, 0.03 mm below/);
  assert.match(answer("Head bolt diameter inspection. Point B 10.8 mm. Minimum diameter 11 mm.").detail, /point B measures 10.8 mm, 0.2 mm below/i);
  assert.match(answer("Head bolt diameter inspection. Point A 11.2 mm. Minimum diameter 11 mm.").question ?? "", /point B/);
});

test("keeps uncertain readings, unrelated specifications and reuse policy separate", () => {
  for (const follow of ["Is the minimum diameter 11 mm?", "The minimum length is 11 mm.",
    "Maybe minimum diameter 11 mm.", "Another bolt: minimum diameter 11 mm.",
    "Correction: point A was wrong. Minimum diameter 11 mm.", "Minimum diameter 11 mm. Minimum diameter 11.1 mm.",
    "The manual says the head bolts are single-use. Minimum diameter 10 mm."]) {
    assert.doesNotMatch(answer(report, follow).detail, comparison, follow);
  }
  assert.doesNotMatch(answer("TTY head bolt. Point A 11.2 mm. Point B 11.3 mm. Minimum diameter 11 mm.").detail, comparison);
  assert.doesNotMatch(answer(report + " A) Minimum diameter 11 mm. B) Minimum diameter 10 mm.").detail, comparison);
  assert.match(answer("I lost track of the final angle pass on the head bolts.").detail, /twice.*recovery procedure/);
});

test("distinguishes joint preparation, intentional coolant restrictions and repeat leakage", () => {
  assert.match(answer("What does a head gasket seal?").detail, /combustion pressure.*coolant and oil/i);
  assert.match(answer("Why did my cylinder head bolt bottom out in a blind hole?").detail, /trapped liquid/i);
  assert.match(answer("Can I enlarge the small coolant holes in the head gasket?").detail, /meter coolant/);
  assert.match(answer("Which side of this head gasket goes up?").detail, /directional marks/);
  assert.match(answer("Can I spray copper sealant on the head gasket?").detail, /dry installation/);
  assert.match(answer("New head gasket leaks after replacement. Should I retorque it?").detail, /localize the leak/);
  assert.doesNotMatch(answer("The valve cover bolt is leaking.").detail, /head bolt diameter|head-to-block/);
  assert.equal(answer(report + " My brake pedal goes to the floor.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(group => group.tasks).find(task => task.id === "A1.B.15");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 9);
});
