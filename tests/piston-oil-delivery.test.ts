import assert from "node:assert/strict";
import test from "node:test";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

const reply = (...reports: string[]) => replayMechanicConversation(reports, {})!.guidance;
const start = "How do I check the piston oil squirters?";

test("identifies the oil path and physical inspection before assigning a cause", () => {
  const g = reply(start);
  assert.match(g.detail, /underside.*gallery/i);
  assert.match(g.question ?? "", /engine|nozzle/i);
  assert.ok(g.sources.length);
  assert.equal(g.showParts, undefined);
});

test("a gallery pressure reading leaves individual flow and aim unresolved", () => {
  const g = reply(start, "The main oil gallery pressure is normal.");
  assert.match(g.detail, /pressure at the (?:switch|gauge|measurement)/i);
  assert.match(g.detail, /individual|each nozzle/i);
});

test("separates a single dry outlet from loss of flow at every outlet", () => {
  assert.match(reply(start, "One jet is dry but the others spray.").detail, /local feed/i);
  assert.match(reply(start, "All the jets are dry.").detail, /shared supply/i);
});

test("passing air through a nozzle leaves its installed spray direction unverified", () => {
  const g = reply(start, "Air passes through it on the bench.");
  assert.match(g.detail, /open passage/i);
  assert.match(g.detail, /target|aim/i);
});

test("distinguishes an observed target miss from a hypothetical or corrected report", () => {
  const hit = "The stream hits the target.";
  assert.match(reply(start, "The stream misses the target.").detail, /reported stream is off target/i);
  assert.match(reply(start, "The stream misses the target.", "Correction: " + hit).detail, /on target under the reported test conditions/i);
  for (const message of ["What if the stream misses the target?", "I can't tell whether the stream misses the target.",
    "The stream never misses the target.", "A) The stream misses the target. B) It is blocked."]) {
    assert.doesNotMatch(reply(start, message).detail, /reported stream is off target/i);
  }
});

test("keeps marks found after piston installation separate from proof of cooling failure", () => {
  const g = reply(start, "There is a witness mark in the piston skirt recess.");
  assert.match(g.detail, /contact/i);
  assert.match(g.detail, /deform|bend/i);
});

test("explains the scope of Audi N522 and F447 with separate command and pressure evidence", () => {
  const g = reply("For Audi N522, does energizing the valve turn on the piston cooling jets?");
  assert.match(g.detail, /energizing N522 closes/i);
  const next = reply(start, "On this Audi, F447 closes.");
  assert.match(next.detail, /jet gallery/i);
  assert.match(next.detail, /individual|each nozzle/i);
});

test("keeps a loose nozzle distinct from a restricted one", () => {
  const g = reply("One piston cooling nozzle is loose in the crankcase.");
  assert.match(g.detail, /retention|retaining/i);
  assert.match(g.detail, /pressure/i);
});

test("leaves other systems and urgent oil warnings with their existing routes", () => {
  assert.doesNotMatch(reply(start, "My windshield washer nozzle is clogged.").title, /piston/i);
  assert.equal(reply(start, "The red oil pressure light is on while driving.").urgency, "IMMEDIATE");
});

test("uses a follow-up about neighboring jets only within the same comparison", () => {
  const dry = "One jet is dry.";
  const neighbors = "The others spray.";
  const scoped = reply(start, dry, neighbors);
  assert.match(scoped.detail, /local feed/i);
  assert.match(scoped.question ?? "", /dry nozzle and its feed/i);
  assert.doesNotMatch(reply(start, dry, "My fuel injector is clogged.", neighbors).detail, /local feed/i);
  assert.doesNotMatch(reply(start, dry, "What if the others spray?").question ?? "", /dry nozzle and its feed/i);
});
