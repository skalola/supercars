import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const first = "I just lifted the cylinder head. What should I record before I clean it?";

test("uses gasket track endpoints and preserves uncertainty when evidence is lost", () => {
  assert.match(reply(first).detail, /both faces.*orientation/);
  assert.match(reply(first, "A black track goes between two cylinders.").detail, /gas passing between/);
  assert.match(reply(first, "A dark track runs from the fire ring to a coolant opening.").detail, /gas path into the cooling jacket/);
  const deposit = reply(first, "White deposits near a coolant passage.");
  assert.match(deposit.detail, /pressure-test results/);
  assert.doesNotMatch(deposit.detail, /gas path into the cooling jacket/);
  assert.doesNotMatch(reply(first, "I never discarded the gasket.").title, /recover the remaining/i);
  assert.doesNotMatch(reply(first, "I already cleaned the tire.").title, /recover the remaining/i);
  assert.match(reply(first, "I already discarded the gasket.").question ?? "", /photographs or pre-removal test results/);
});

test("connects disassembly and cleaning choices to inspection quality", () => {
  assert.match(reply("What order do I loosen the head bolts?").detail, /removal order and stages/);
  assert.match(reply("During cylinder head removal where do the shims go?").detail, /orientation.*tray/);
  const disc = reply("I already cleaned the cylinder head deck with a Roloc disc.");
  assert.match(disc.detail, /base metal.*grit/);
  assert.equal(disc.sources.length, 2);
  assert.match(reply("How do I prepare the aluminum cylinder head deck?").detail, /plastic scraper/);
  assert.doesNotMatch(reply("Which way do I fit the new head gasket?").title, /Record the joint/);
});

test("limits teardown follow-ups to the active subject and retains higher-priority guidance", () => {
  assert.doesNotMatch(reply(first, "My tire is flat.", "White deposits at a coolant port.").title, /fluid evidence/);
  assert.equal(reply(first, "Now I smell raw gas.").urgency, "IMMEDIATE");
  const head = aseTaskCoverage().topics.flatMap(topic => topic.tasks).filter(t => t.id.startsWith("A1.B."));
  assert.equal(head.length, 20);
  assert.ok(head.every(t => t.evidenceStatus === "PARTIAL_CANDIDATE"));
  assert.equal(head.find(t => t.id === "A1.B.1")?.supportingEvidence?.length, 9);
});
