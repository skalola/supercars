import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;

test("a keeper fault takes priority over normal spring force or a nonurgent code", () => {
  for (const observation of ["The keeper is upside down.", "One keeper is not fully seated.", "The valve lock fell out.", "The valve keeper is missing, can I restart it?"]) {
    const g = reply("P0301. Valve spring pressure meets spec. " + observation);
    assert.equal(g.urgency, "IMMEDIATE");
    assert.match(g.detail, /Keep the engine off/);
    assert.equal(g.showParts, undefined);
  }
  assert.match(reply("How do I assess valve retention?", "One keeper sits proud.").title, /keeper retention/i);
  assert.match(reply("The valve keeper is missing. My brake pedal goes to the floor.").title, /stop driving/i);
});

test("keeper, groove and retainer surface findings retain their own evidence", () => {
  const g = reply("The valve spring retainer is cracked. There's a burr on the stem groove.");
  assert.match(g.title, /retainer damage/i);
  assert.match(g.title, /groove damage/i);
  assert.equal(new Set(g.sources.map(s => s.href)).size, 2);
  assert.match(reply("A spare valve retainer on the bench is damaged. The retainer is cracked.").detail, /out of service/);
  assert.match(reply("Valve keepers aren't missing, but the retainer is cracked.").title, /retainer damage/i);
  const seated = reply("How do I check valve retention?", "Both keepers are fully seated.");
  assert.match(seated.title, /reported seated/);
  assert.match(seated.detail, /before making a reuse decision/);
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(task => task.id === "A1.B.5")!;
  assert.equal(task.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 3);
});

test("possibilities, negations and exam choices supply no inspected defect", () => {
  for (const message of [
    "Could a missing valve keeper explain my misfire?",
    "The valve retainers are not cracked. No keeper is missing.",
    "I'm checking for a cracked valve retainer.",
    "What checks establish valve retention? A) One keeper is missing. B) A crank sensor is bad.",
    "The valve keepers are present. The cover is cracked.",
  ]) assert.equal(reply(message).urgency, "UNDETERMINED", message);
  assert.doesNotMatch(reply("The tire valve stem groove is damaged.").title, /valve stem groove damage/i);
  assert.doesNotMatch(reply("How do I check valve retention?", "My door lock is missing.").title, /valve keeper/i);
});

test("hardware fit requires both the taper pairing and the stem and groove application", () => {
  assert.match(reply("Can I use 7-degree valve locks with a 10-degree retainer?").detail, /7° locks and 10° retainer have incompatible tapers/);
  const same = reply("The valve locks are 7 degrees and the retainer is 7 degrees.");
  assert.match(same.detail, /stem diameter and groove profile/);
  assert.doesNotMatch(same.detail, /have incompatible|safe to install/);
  assert.match(reply("Valve spring seat measured 270 N at 40 mm. Seat spec 260 to 280 N at 40 mm.").detail, /within/);
});
