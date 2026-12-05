import assert from "node:assert/strict";
import test from "node:test";
import chapter from "../examples/engineering-chapters/basic-motor-control-meters.json";
import { reasonAboutCircuit, retrieveCircuitPrinciple, type CircuitApplication } from "@/modules/mechanic-intelligence/domain/circuit-principle";
import { circuitMeasurementGuidance } from "@/modules/mechanic-intelligence/domain/circuit-measurement-guidance";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";

const applications = [
  ["starter", "starter", "cranking speed"],
  ["blower", "cabin blower", "blower speed"],
  ["fuelPump", "electric fuel pump", "fuel pressure and flow"],
] as const satisfies readonly (readonly [CircuitApplication, string, string])[];

test("three distinct applications retrieve one versioned principle and ask for the relevant output", () => {
  for (const [id, name, output] of applications) {
    const { principle } = retrieveCircuitPrinciple(id);
    assert.equal(principle.id, "resistive-loaded-voltage-drop");
    assert.equal(principle.reviewClaim.revision, chapter.revision);
    assert.equal(principle.reviewClaim.sourceCode, chapter.sourceCode);
    assert.ok(chapter.claims.some(claim => claim.key === principle.reviewClaim.key));
    const result = getConsumerGuidance(`I read 12 V at the unplugged ${name} connector.`);
    assert.equal(result.title, `Interpret the ${name} circuit reading`);
    assert.match(result.detail, /even through a poor connection/);
    assert.ok(result.nextChecks?.some(check => check.includes(output)));
    assert.ok(result.sources.every(source => source.href !== chapter.url));
    assert.equal(result.showParts, undefined);
  }
});

test("a reported scoped comparison supports or weakens resistance on the tested side only", () => {
  const answer = (text: string) => getConsumerGuidance(text).detail;
  assert.match(answer("The electric fuel pump power drop was within the vehicle limit under load."), /weakens the case against this section/);
  assert.match(answer("The blower motor ground drop was above the OEM limit under load."), /return side.*stronger suspect/);
  for (const text of [
    "The starter feed drop was 0.4 volts under load.",
    "What if my starter feed drop was above the OEM limit under load?",
    "My starter feed drop was not above the OEM limit under load.",
    "My starter feed drop was above the limit unloaded.",
    "My starter feed drop was above the limit under load or within the limit.",
    "My starter feed drop was above the limit. A different test was under load.",
  ]) assert.doesNotMatch(answer(text), /stronger suspect|weakens the case against this section/, text);
  assert.match(reasonAboutCircuit("starter", "UNKNOWN", { side: "feed", result: "ABOVE_LIMIT" }).detail, /depends on where/);
});

test("follow-ups keep measurement context while urgent and unsupported applications retain their routes", () => {
  assert.match(getConsumerGuidance("The cabin blower has battery voltage.", "I tested it unplugged.").detail, /even through a poor connection/);
  assert.match(getConsumerGuidance("The starter voltage was checked.", "Correction: the connector was unplugged.").detail, /even through a poor connection/);
  assert.equal(getConsumerGuidance("The electric fuel pump has 12 volts and I smell raw fuel.").urgency, "IMMEDIATE");
  for (const inquiry of [
    ["What is the voltage drop across a 48 V starter-generator?"],
    ["The starter and blower both have a voltage drop."],
    ["My starter connector had 12 volts.", "The alternator shows 14 volts."],
    ["My mechanical fuel pump is weak."],
  ]) assert.equal(circuitMeasurementGuidance(inquiry), undefined);
});

test("the meter method takes precedence over a known load and missing factory data remains open", () => {
  const ohms = getConsumerGuidance("The blower voltage looked fine earlier.", "The shop measured resistance while it was powered.");
  assert.equal(ohms.title, "Verify how resistance was measured");
  assert.match(ohms.nextChecks![0], /isolate.*verify zero voltage.*repeat/);
  assert.equal(getConsumerGuidance("What is the factory limit for voltage drop at this starter?").title,
    "Identify the circuit before selecting a limit");
  assert.equal(getConsumerGuidance("Which OEM voltage drop limit applies to the blower on this engine swap installation?").nextTest,
    "IDENTIFY_CONFIGURATION_AND_SOURCE");
  assert.match(getConsumerGuidance("The in-tank lift unit connector shows battery voltage unplugged.").detail,
    /cannot establish current-carrying ability/);
  assert.notEqual(getConsumerGuidance("High-voltage starter-generator resistance reading").title, ohms.title);
  assert.equal(getConsumerGuidance("The fuel pump resistance reading was erratic and I smell raw fuel.").urgency, "IMMEDIATE");
});

test("bench continuity and the operating-current question select the same action for readers and clients", () => {
  const bench = "The starter feed lead passed a continuity test on the bench.";
  for (const observations of [[bench + " Does it carry operating current?"], [bench, "Does it carry operating current?"]]) {
    const guidance = circuitMeasurementGuidance(observations)!;
    assert.equal(guidance.nextTest, "CHECK_FEED_UNDER_LOAD");
    assert.match(guidance.nextChecks![0], /positive feed voltage drop under/);
    assert.match(guidance.detail, /small test current/);
  }
  const powered = circuitMeasurementGuidance(["The powered blower circuit had an ohms reading. Can it carry operating current?"]);
  assert.equal(powered?.nextTest, "VERIFY_ISOLATION_THEN_RETEST");
  const followUp = circuitMeasurementGuidance(["The starter ohms reading was taken while powered.", "Can it carry normal current?"]);
  assert.equal(followUp?.nextTest, "VERIFY_ISOLATION_THEN_RETEST");
});

test("a measured return path within spec leads to checking the feed, while competing conditions stay unresolved", () => {
  const measured = "Under load the shop measured from the starter housing to the negative battery post.";
  const result = getConsumerGuidance(measured + " The reading was within the limit. What next?");
  assert.equal(result.nextTest, "CHECK_FEED_UNDER_LOAD");
  assert.match(result.nextChecks![0], /positive feed/);
  for (const extra of ["The feed reading was within the limit.", "Was the reading within the limit?", "The reading was above the limit or within the limit."]) {
    assert.equal(getConsumerGuidance(measured + " " + extra).nextTest, undefined);
  }
});

test("interprets the actual pair in either order and declines a conflicting side label", () => {
  const placement = "The shop measured under load between battery positive and the starter feed terminal. ";
  assert.equal(getConsumerGuidance(placement + "The drop was above the limit.").nextTest, "LOCALIZE_FEED_LOSS");
  assert.equal(getConsumerGuidance(placement + "The drop was above the return-side limit.").nextTest, undefined);
  assert.equal(getConsumerGuidance("We measured between the blower housing and battery negative under load. The drop was above the limit.").nextTest, undefined);
  const reverse = "Under load we measured from the starter housing to battery negative. ";
  assert.equal(getConsumerGuidance(reverse + "The loss was above the OEM limit.").nextTest, "LOCALIZE_RETURN_LOSS");
});

test("a confirmation keeps a loaded comparison without borrowing a load state from a repeat", () => {
  const repeat = " The technician obtained the same result a second time during slow cranking.";
  assert.equal(getConsumerGuidance("The starter feed loss was above the limit under load." + repeat).nextTest, "LOCALIZE_FEED_LOSS");
  assert.equal(getConsumerGuidance("The starter feed loss was above the limit." + repeat).nextTest, undefined);
  assert.equal(getConsumerGuidance("The starter feed loss was above the limit under load. A repeat on different posts produced the same result.").nextTest, undefined);
});
