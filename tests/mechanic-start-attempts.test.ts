import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import type { DiagnosticVehicleIdentity } from "@/modules/mechanic-intelligence/domain/vehicle-diagnostic-references";

function replay(messages: string[], vehicle: DiagnosticVehicleIdentity = {}) {
  return replayMechanicConversation(messages, vehicle)!.guidance;
}

test("uneven rotation warrants comparison and a later cylinder result narrows the check", () => {
  const start = "When I turn the key the engine cranks in bursts instead of at a steady pace.";
  assert.match(getConsumerGuidance(start).nextChecks?.join(" ") ?? "", /relative compression/);
  assert.match(replay([start, "The garage found one cylinder low on a compression test"]).nextChecks?.join(" ") ?? "", /leakage test/);
  assert.doesNotMatch(getConsumerGuidance("My engine cranks smoothly. It runs unevenly only after it starts.").title, /uneven cranking/i);
  assert.doesNotMatch(getConsumerGuidance("My electric car radio reboots whenever I start my playlist.").title, /starting load|low-voltage supply/i);
});

test("start-time resets prompt loaded supply and ground checks across turns", () => {
  const start = "Every start attempt makes the dash lights fade and the radio reboots.";
  const reply = replay([start, "My voltage reading was taken before starting. Could the ground cable still be bad?"]);
  assert.match(reply.detail, /switched off cannot rule out a poor connection/);
  assert.match(reply.nextChecks?.join(" ") ?? "", /voltage drop/);
  assert.ok(reply.sources.length && !reply.showParts);
  assert.equal(replay([start, "Smoke coming from the battery"]).urgency, "IMMEDIATE");
});

test("quiet hybrid startup uses the selected vehicle and distinguishes the latest Ready state", () => {
  const hybrid = { makeSlug: "toyota", modelSlug: "prius", year: 2017 };
  const start = "I pushed the power button but heard nothing. Is the car running?";
  assert.match(replay([start], hybrid).question ?? "", /stay on.*flash briefly/);
  assert.match(replay([start, "READY came on and stayed lit."], hybrid).detail, /able to move/);
  assert.doesNotMatch(replay([start, "Ready came on briefly and went back out"], hybrid).detail, /able to move/);
  assert.doesNotMatch(replay([start], { makeSlug: "ford", modelSlug: "mustang" }).title, /hybrid/i);
  assert.doesNotMatch(replay(["The start button is fine but the radio is silent."], hybrid).title, /hybrid/i);
});

test("a tortoise display and reduced acceleration take the EV warning path, including a follow-up stop", () => {
  const start = "A tortoise symbol showed up on the instrument cluster and my EV struggles to accelerate.";
  assert.match(replay([start]).nextChecks?.join(" ") ?? "", /full warning and charge level/);
  assert.match(replay([start, "EV system cold"]).nextChecks?.join(" ") ?? "", /temperature warning/);
  assert.equal(replay([start, "I can no longer maintain a safe speed"]).urgency, "IMMEDIATE");
  assert.doesNotMatch(getConsumerGuidance("There is a turtle sticker on my Leaf dashboard and it barely accelerates.").title, /electric propulsion power/i);
});

test("alternating speed belongs to the rotating engine during the starting attempt", () => {
  for (const message of [
    "It goes fast-slow-fast while the starter is turning the motor.",
    "The starter was spinning the engine slow, then fast, then slow.",
  ]) assert.match(replay([message]).nextChecks?.join(" ") ?? "", /relative compression/);
  for (const message of [
    "It goes fast then slow on the highway.",
    "The engine cranked smoothly but the idle went fast then slow.",
  ]) assert.doesNotMatch(replay([message]).title, /uneven cranking/);
});

test("instrument loss can be reported alongside an ignition key action", () => {
  for (const message of [
    "All the gauges blink out the moment I twist the key.",
    "My instrument cluster went dark when I twisted the ignition key.",
  ]) assert.match(replay([message]).nextChecks?.join(" ") ?? "", /voltage drop/);
  for (const message of [
    "What if the gauges blink out when I twist the key?",
    "The gauges went dark when I turned the key to unlock the door.",
  ]) assert.doesNotMatch(replay([message]).title, /low-voltage supply/);
});

test("lack of engine sound after operating POWER prompts for hybrid Ready status", () => {
  const hybrid = { makeSlug: "toyota", modelSlug: "prius" };
  assert.match(replay(["I hit POWER on our Prius. Didn't hear the motor catch. Is it switched on?"]).question ?? "", /Ready indicator/);
  assert.match(replay(["I tapped power. The motor made no sound."], hybrid).question ?? "", /Ready indicator/);
  for (const message of [
    "I pressed power on the stereo. I heard nothing.",
    "I didn't tap power. I couldn't hear the engine.",
  ]) assert.doesNotMatch(replay([message], hybrid).title, /hybrid/i);
});
