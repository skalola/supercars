import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const inspection = "The intake valve stem seal lip is cut.";
const prefix = "Valve stem seal inspection. ";

test("oil smoke and seal damage have separate evidentiary weight", () => {
  const smoke = reply("Blue smoke from the tailpipe after parking overnight. Is it the valve seals?");
  assert.match(smoke.detail, /crankcase ventilation/);
  assert.match(smoke.detail, /depending on the engine/i);
  assert.equal(smoke.showParts, undefined);
  assert.match(reply("Blue smoke from the tailpipe after parking overnight.", "It clears at startup. Uses a quart every 1,000 miles.").detail, /oil added and distance traveled/);
  assert.doesNotMatch(reply("Oil consumption is up. Could my valve seals be worn?").detail, /blue exhaust puff/);
  const finding = reply(inspection, "The shop measured guide clearance above the service limit.");
  assert.match(finding.detail, /lip damage/);
  assert.match(finding.detail, /new seal cannot correct/);
  assert.match(reply(inspection, "Guide clearance is within the service limit.").detail, /replace the damaged seal/i);
  for (const report of ["Could the seal lip be torn?", "The seal lip is not torn.", "The door seal is torn.",
    "Which inspection is relevant? A) The seal lip is torn. B) The guides are worn."]) {
    assert.doesNotMatch(reply(prefix + report).title, /reported seal lip damage/);
  }
});

test("a measured guide clearance uses the matching limit once and preserves conflicting findings", () => {
  const result = reply(inspection, "Guide clearance measured .085 mm. Maximum clearance .060 mm.");
  assert.match(result.detail, /0.025 mm above/);
  assert.match(result.detail, /seal lip damage/);
  assert.match(reply(prefix + "Guide clearance measured .05 mm. Maximum clearance .05 mm.").detail, /within the supplied upper limit/);
  for (const report of [
    "Guide clearance measured .085 mm. Maximum clearance .06 inches.",
    "Radial guide clearance measured .085 mm. Maximum clearance .06 mm.",
    "Cylinder 1 guide clearance measured .085 mm. Cylinder 3 maximum clearance .06 mm.",
    "Guide clearance measured .085 mm. Could the maximum clearance be .06 mm?",
    "Guide clearance measured .085 mm. Maximum clearance .06 to .07 mm.",
    "Guide clearance measured .085 mm. Minimum clearance .06 mm.",
    "Guide clearance is within spec. Guide clearance measured .085 mm. Maximum clearance .06 mm.",
  ]) assert.doesNotMatch(reply(prefix + report).detail, /0.025 mm above|within the supplied upper limit/, report);
  assert.match(reply(prefix + "Guide bore 6.08 mm, stem diameter 6 mm. Maximum clearance .05 mm.").detail, /0.03 mm above/);
});

test("routing selects the service method, preserves retention hazards and records the A1 task", () => {
  assert.match(reply("Can I service valve stem seals without removing the head?").detail, /valve needs independent support/);
  assert.match(reply("The head is off for guide work. When should I install valve stem seals?").detail, /after guide work/);
  assert.match(reply("Why protect the valve stem seal at the keeper grooves?").detail, /sleeve/);
  assert.match(reply("Where does the O-ring valve stem seal go?").detail, /groove below the keepers/);
  assert.match(reply("How does an umbrella valve seal work?").detail, /umbrella seal moves with the valve/);
  assert.equal(reply("The valve stem seal is new. One valve keeper is missing.").urgency, "IMMEDIATE");
  assert.doesNotMatch(reply("The tire valve stem seal leaks at the rim.").detail, /guide clearance|umbrella seal/);
  const task = aseTaskCoverage().topics.flatMap(t => t.tasks).find(t => t.id === "A1.B.6");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.ok(task.supportingEvidence?.some(e => e.id === "valve-guide-diametral-clearance"));
});
