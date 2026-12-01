import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

test("guest guidance escalates immediate concerns before ordinary follow-up prompts", () => {
  const fire = getConsumerGuidance("A warning came on", "Smoke coming from under the hood");
  assert.equal(fire.urgency, "IMMEDIATE");
  assert.equal(fire.question, undefined);
  assert.match(fire.sources[0].href, /usfa\.fema\.gov/);
  assert.equal(getConsumerGuidance("The brake pedal went to the floor").urgency, "IMMEDIATE");
});

test("guest guidance collects observations without announcing a cause, a safe-to-drive status, or a replacement", () => {
  const initial = getConsumerGuidance("My car clicks when I start it");
  assert.equal(initial.urgency, "UNDETERMINED");
  assert.match(initial.question ?? "", /turn over, click, or stay silent/);
  const followUp = getConsumerGuidance("My car clicks when I start it", "It stays silent after the click");
  assert.equal(followUp.urgency, "UNDETERMINED");
  assert.match(followUp.question ?? "", /dashboard lights/);
  assert.match(followUp.detail, /test the battery and connections before replacing a starter/);
  assert.equal(followUp.showParts, undefined);
});

test("uses observations already supplied and keeps parts browsing separate from diagnosis", () => {
  const noStart = getConsumerGuidance("My car won’t start. It clicks once and the headlights dim.");
  assert.equal(noStart.title, "Have the battery and connections tested");
  assert.equal(noStart.question, undefined);
  const code = getConsumerGuidance("The check engine light came on with P0302");
  assert.match(code.title, /P0302.*cylinder 2/i);
  assert.doesNotMatch(code.question ?? "", /exact warning message or code/);
  assert.equal(getConsumerGuidance("Find an engine air filter").showParts, true);
  assert.equal(getConsumerGuidance("Find brake pads because my pedal feels different").showParts, undefined);
  assert.equal(getConsumerGuidance("Find brake pads", "The brake pedal went to the floor").urgency, "IMMEDIATE");
});

test("engine code guidance resolves cited definitions, related codes, and an unknown scanner code", () => {
  const known = getConsumerGuidance("Can you explain p0299 and P0171? p0299 was pending.");
  assert.match(known.title, /P0299.*boost pressure/i);
  assert.equal(known.otherCodes?.length, 1);
  assert.match(known.otherCodes?.[0] ?? "", /P0171.*bank 1/i);
  assert.ok(known.nextChecks?.length);
  assert.ok(known.sources.every(({ href }) => href.startsWith("https://static.nhtsa.gov/")));
  assert.match(known.question ?? "", /year, make, model, and engine/);
  assert.equal(getConsumerGuidance("P0299", undefined, true).question, undefined);
  const unknown = getConsumerGuidance("My scanner shows P1FAB");
  assert.match(unknown.detail, /don’t have a verified definition/);
  assert.equal(unknown.nextChecks, undefined);
});

test("misfire follow-ups escalate flashing and withhold a parts suggestion from the code alone", () => {
  assert.match(getConsumerGuidance("P0302").question ?? "", /steady or flashing/);
  assert.equal(getConsumerGuidance("P0302", "It’s flashing").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("P0302 and the check engine light is not flashing").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("My check engine light is flashing").urgency, "IMMEDIATE");
  const part = getConsumerGuidance("P0302", "Should I buy a new coil?");
  assert.match(part.detail, /hold off on buying a part/);
  assert.equal(part.showParts, undefined);
});
