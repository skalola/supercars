import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const first = "What should I check before the first start of my replacement engine?";

test("selects a scoped oiling method and distinguishes tool pressure from engine delivery", () => {
  assert.match(reply(first).question ?? "", /which engine/i);
  assert.match(reply(first, "CT350 crate engine.").detail, /pump drive shaft/);
  assert.match(reply(first, "The guide says cranking with fuel disabled.").detail, /starter cooling/);
  const ls = "Chevrolet Performance LS3 long block.";
  assert.match(reply(first, ls).detail, /external preluber/);
  const missing = reply(first, ls, "Only the tank gauge moved.");
  assert.match(missing.detail, /keep the engine off/);
  assert.match(missing.detail, /engine oil-pressure gauge/);
  assert.match(reply(first, ls, "Only the tank gauge moved.", "Can I start it?").title, /hold the first start/i);
  assert.doesNotMatch(reply(first, "Not sure whether it is CT350 or LS3.").detail, /distributor opening|external preluber/);
});

test("distinguishes contamination, mechanical alignment and unrelated observations", () => {
  assert.match(reply("Installing a replacement engine after a spun rod bearing. Reuse the cooler?").detail, /debris.*cooler and its lines/);
  assert.match(reply("Installing a replacement engine. Can the bellhousing bolts close the gap?").detail, /seat flush/);
  assert.match(reply(first, "The dipstick is full.").detail, /cannot establish that oil has circulated/);
  assert.doesNotMatch(reply(first, "The tire is flat.", "Only the tank gauge moved.").title, /first start|oil gallery/i);
  assert.doesNotMatch(reply("How to prime the fuel pump?").detail, /preluber|oil galleries/);
});

test("retains urgent oil-pressure and fuel warnings during commissioning", () => {
  assert.match(reply(first, "No oil pressure during priming.").detail, /keep the engine off/);
  const running = reply(first, "Engine running. Oil pressure gauge reads 0 psi.");
  assert.equal(running.urgency, "IMMEDIATE");
  assert.match(running.detail, /switch off/);
  assert.notEqual(reply(first, "Engine running. Oil pressure gauge reads 0.8 bar.").urgency, "IMMEDIATE");
  assert.notEqual(reply("Key on, engine off. Oil pressure gauge reads 0 psi.").urgency, "IMMEDIATE");
  assert.equal(reply(first, "Now I smell raw gas.").urgency, "IMMEDIATE");
  const task = aseTaskCoverage().topics.flatMap(t => t.tasks).find(t => t.id === "A1.C.1");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 6);
});
