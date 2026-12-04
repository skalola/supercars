import test from "node:test";
import assert from "node:assert/strict";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...turns: string[]) => replayMechanicConversation(turns, {})!.guidance;
const fuel = "Does a worn cam lobe affect my high-pressure fuel pump?";
const unknown = "What should I inspect on a cam-driven pump?";

test("follows confirmed pump and follower evidence while preserving the scan code", () => {
  assert.match(reply(fuel).detail, /plunger travel/);
  const code = reply("P0087 on a cam-driven HPFP.", "The follower has a hole in its base.");
  assert.match(code.title, /P0087/);
  assert.match(code.detail, /plunger tip/);
  assert.equal(code.topic, "DIAGNOSTIC_CODE");
  assert.ok(code.sources.some(s => s.href.includes("10124680")));
  assert.match(reply(fuel, "The follower face looks normal.").detail, /normal inspection/);
  assert.doesNotMatch(reply(fuel, "What if the follower face looks normal?").title, /inspected follower condition/);
  assert.doesNotMatch(reply("P0087 on an electric in-tank pump.").detail, /plunger/);
});

test("keeps accessory identity across relevant turns and drops it after a topic change", () => {
  assert.match(reply(unknown).question ?? "", /fuel pump.*coolant pump.*vacuum pump/);
  assert.match(reply(unknown, "The water pump.").detail, /exhaust camshaft/);
  assert.match(reply(unknown, "The water pump.", "The pulley turns.").detail, /intact impeller/);
  assert.doesNotMatch(reply(fuel, "The follower has a hole.", "My tire is flat.").detail, /plunger tip|pump stroke/);
  assert.match(reply("The cam-driven vacuum pump seized again.").detail, /oil feed.*overload/);
  assert.match(reply("My camshaft-driven vacuum pump coupling broke.").detail, /both mating ends/);
  assert.equal(reply(fuel, "Now I smell raw gas.").urgency, "IMMEDIATE");
  assert.equal(reply("Cam-driven water pump. Engine is overheating.").urgency, "IMMEDIATE");
});

test("maps A1.B.20 to contact, coupling, lubrication and impeller relationships", () => {
  const task = aseTaskCoverage().topics.flatMap(topic => topic.tasks).find(t => t.id === "A1.B.20");
  assert.equal(task?.evidenceStatus, "PARTIAL_CANDIDATE");
  assert.equal(task.supportingEvidence?.length, 7);
});
