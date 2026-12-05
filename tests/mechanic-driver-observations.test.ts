import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

const observations = [
  ["engine-combustion", "low-cylinder-compression", "After the compression check the mechanic wrote that cylinder four was lower than the rest.", /leakage test/],
  ["transmission", "delayed-gear-engagement", "Reverse takes several seconds to engage on the first start of the day.", /range request/],
  ["transmission", "clutch-slip", "On my manual transmission the rev counter shoots up while road speed barely changes.", /clutch release/],
  ["steering-suspension", "steering-wheel-off-center", "Going straight the steering wheel points left.", /alignment/],
  ["hvac", "unequal-vent-temperature", "Air from the left vent feels hot while the right vent blows cool.", /matching temperature/],
] as const;

test("reported relationships reach the same sourced check through consumer guidance and scoped retrieval", () => {
  for (const [system, id, report, check] of observations) {
    assert.equal(retrieveDiagnosticFamily([report], [system])?.id, id, report);
    assert.equal(retrieveDiagnosticFamily([report], ["brakes"]), undefined);
    const reply = getConsumerGuidance(report);
    assert.match(reply.nextChecks?.join(" ") ?? "", check);
    assert.ok(reply.sources.length && !reply.showParts);
  }
});

test("fresh observations, configuration and corrections constrain the next inspection", () => {
  const vent = observations[4][2];
  const newer = replayMechanicConversation([vent, "The two zones used different settings."], {});
  assert.match(newer?.guidance.detail ?? "", /different settings/);
  const revised = getConsumerGuidance(vent, "Correction: Both sides now feel the same.");
  assert.notEqual(revised.title, getConsumerGuidance(vent).title);
  const speed = "The rev counter shoots up while road speed barely changes.";
  assert.match(getConsumerGuidance(speed).question ?? "", /transmission/);
  assert.doesNotMatch(getConsumerGuidance("My fully electric van. " + speed).title, /clutch/i);
  assert.equal(retrieveDiagnosticFamily([observations[0][2], "Correction: compression is normal."], ["engine-combustion"]), undefined);
  assert.equal(retrieveDiagnosticFamily([observations[0][2], observations[4][2]], ["engine-combustion", "hvac"]), undefined);
});

test("negative, unrelated and hypothetical details cannot establish a split or a delayed engagement", () => {
  for (const input of ["I recently looked at the steering wheel and the air vents.",
    "No delay engaging reverse, and the steering wheel stays centered.",
    "The reverse camera takes several seconds to engage.",
    "Only the right rear wheel is hot; the left one is cool.",
    "If reverse takes several seconds to engage, would I need a new transmission?"]) {
    const title = getConsumerGuidance(input).title;
    assert.doesNotMatch(title, /compare the two front vents|delayed engagement|off-center wheel/i, input);
  }
});

test("safety reports take priority over ordinary checks even in the past tense", () => {
  assert.equal(getConsumerGuidance("Compression was fine but engine oil pressure was low at a red light.").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("Oil pressure was not low.").urgency, "UNDETERMINED");
  assert.equal(getConsumerGuidance("Steering wheel is crooked and I lost steering.").urgency, "IMMEDIATE");
});
