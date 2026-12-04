import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { electricPropulsionEvidence as families } from "@/modules/mechanic-intelligence/domain/electric-propulsion-evidence";
import { mechanic100Coverage } from "@/modules/mechanic-intelligence/domain/mechanic-100";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

const ready = "My hybrid won't enter Ready mode";
const power = "My EV shows a turtle icon";
const response = (...messages: string[]) => replayMechanicConversation(messages, {})!.guidance;

test("both propulsion families are retrievable, linked to the Assistant and complete planned coverage", () => {
  assert.equal(mechanic100Coverage().sourceBacked, 101);
  for (const [id, family] of Object.entries(families)) {
    for (const phrase of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([phrase], ["high-voltage"])?.id, id, phrase);
      assert.equal(getConsumerGuidance(phrase).title, family.title, phrase);
    }
  }
  assert.notEqual(getConsumerGuidance("My diesel truck has reduced power").title, families["electric-power-limitation"].title);
});

test("Ready observations distinguish a reset from a silent, enabled hybrid", () => {
  assert.match(response(ready, "The dash restarted").nextChecks?.[0] ?? "", /12-volt supply/);
  assert.match(response(ready, "The dash restarted", "Correction: Ready came on and the engine was silent").detail, /able to move/);
  assert.doesNotMatch(response(ready, "The display never dimmed").nextChecks?.[0] ?? "", /A dimming/);
});

test("charge, temperature and fault messages select different EV inspections", () => {
  assert.match(response(power, "Charge is low").nextChecks?.[0] ?? "", /low-charge instructions/);
  assert.match(response(power, "EV system cold").nextChecks?.[0] ?? "", /temperature warning/);
  assert.match(response(power, "EV system cold", "Service EV system").nextChecks?.[0] ?? "", /propulsion controller/);
  assert.match(response(power, "EV system cold", "Correction: charge is low").nextChecks?.[0] ?? "", /low-charge instructions/);
  assert.match(response(power, "No low charge warning").nextChecks?.[0] ?? "", /full warning/);
  assert.match(response(power, "EV system hot and charge is low").nextChecks?.[0] ?? "", /full warning/);
});

test("inability to maintain speed, stop alerts and damaged equipment preempt routine follow-ups", () => {
  for (const warning of ["I can't keep up with traffic", "The dash says stop safely now", "Stop vehicle and check power supply", "There's an exposed orange cable", "The traction battery is smoking"]) {
    const result = response(power, "EV system cold", warning);
    assert.equal(result.urgency, "IMMEDIATE", warning);
    assert.ok(!result.nextChecks && !result.showParts, warning);
  }
  assert.equal(response("EV system cold. Power reduced").title, families["electric-power-limitation"].title);
  assert.equal(response(power, "I can maintain a safe speed").urgency, "UNDETERMINED");
});

test("a controller cause needs a qualified test with its conditions and the correct powertrain", () => {
  for (const familyId of Object.keys(families) as (keyof typeof families)[]) {
    const input = { familyId, requirements: "CONFIRMED", architecture: "PLUG_IN_HYBRID", safety: "UNDETERMINED" } as const;
    for (const cause of families[familyId].hypotheses) {
      const result = cause.supports[0];
      const complete = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions! } as const;
      for (const partial of [{ ...complete, provenance: "REPORTED" as const }, { ...complete, testConditions: complete.testConditions.slice(1) }]) {
        assert.equal(rankDiagnosticHypotheses({ ...input, findings: [partial] }).status, "INSUFFICIENT_EVIDENCE");
      }
      assert.equal(rankDiagnosticHypotheses({ ...input, findings: [complete] }).candidates[0]?.id, cause.id);
      assert.equal(rankDiagnosticHypotheses({ ...input, architecture: "GASOLINE", findings: [complete] }).candidates.length, 0);
    }
  }
});

test("loss of safe road speed escalates across powertrains and unknown initial symptoms", () => {
  for (const first of ["My pickup feels weak today", "My electric hatchback has a symbol I don't recognize"]) {
    assert.equal(response(first, "It can no longer maintain a safe road speed").urgency, "IMMEDIATE");
    assert.equal(response(first, "I can maintain a safe road speed").urgency, "UNDETERMINED");
    assert.equal(response(first, "What if I can't keep pace with traffic?").urgency, "UNDETERMINED");
  }
  assert.equal(response("Holding at a stop, my brake pedal gradually moves lower").urgency, "IMMEDIATE");
  assert.equal(response("The brake pedal does not gradually move lower").urgency, "UNDETERMINED");
});
