import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { fuelDeliveryEvidence } from "@/modules/mechanic-intelligence/domain/fuel-delivery-evidence";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("fuel families can be retrieved and require matched technical findings", () => {
  for (const [id, family] of Object.entries(fuelDeliveryEvidence)) {
    assert.equal(retrieveDiagnosticFamily([family.symptomVariants[0]], ["fuel-delivery"])?.id, id);
    for (const result of [...family.hypotheses[0].supports, ...family.hypotheses[0].contradicts]) {
      assert.ok(result.requiresVerifiedTest && result.requiredTestConditions!.length >= 3);
    }
  }
});

test("fuel hazards take priority over saved codes, shopping and later routine details", () => {
  for (const [message, followUp, expected] of [
    ["P0087, gasoline dripping under my car", undefined, /pull over/i],
    ["Which pump should I buy?", "Now I smell raw gas", /arrange towing/i],
    ["Put petrol in my diesel, should I start it?", undefined, /engine off/i],
    ["No fuel smell and my fuel line is leaking", undefined, /arrange towing/i],
    ["No fuel smell but diesel in my gas tank", undefined, /engine off/i],
  ] as const) {
    const result = getConsumerGuidance(message, followUp);
    assert.equal(result.urgency, "IMMEDIATE");
    assert.match(result.detail, expected);
    assert.ok(result.sources.length);
    assert.ok(!result.showParts);
  }
  assert.match(getConsumerGuidance("Fuel leak and flames under the hood").title, /get away/i);
  for (const negative of ["No fuel leak", "No fuel odor or fuel leak", "I bought the wrong fuel pump", "I don't smell gas", "Fuel leak was repaired", "I didn't put the wrong fuel in"]) {
    assert.equal(getConsumerGuidance(negative).urgency, "UNDETERMINED", negative);
  }
});

test("fuel checks discriminate parked and hot starts, cylinder flow and suspected contamination", () => {
  for (const [message, target] of [
    ["My car takes forever to start after sitting overnight", /first crank/i],
    ["The engine is hard to restart when hot", /shutdown.*warm restart/i],
    ["The shop said one injector flows less", /across cylinders/i],
    ["Could this be contaminated fuel?", /representative sample/i],
  ] as const) {
    const result = getConsumerGuidance(message);
    assert.equal(result.urgency, "UNDETERMINED");
    assert.match(result.nextChecks?.join(" ") ?? "", target);
    assert.ok(result.sources.length);
  }
  assert.doesNotMatch(getConsumerGuidance("It won't restart when hot, just clicks").title, /warm engine/i);
  assert.doesNotMatch(getConsumerGuidance("My transmission takes longer to go into reverse after sitting overnight").title, /first start/i);
});
