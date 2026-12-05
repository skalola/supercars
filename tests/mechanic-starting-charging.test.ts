import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { startingChargingEvidence } from "@/modules/mechanic-intelligence/domain/starting-charging-evidence";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";

test("starting and charging symptoms retrieve their families and surface their cited checks", () => {
  for (const [id, family] of Object.entries(startingChargingEvidence)) {
    for (const report of family.symptomVariants) {
      assert.equal(retrieveDiagnosticFamily([report], ["starting-charging"])?.id, id, report);
      const reply = getConsumerGuidance(report);
      if (report.includes("while driving")) assert.equal(reply.urgency, "IMMEDIATE");
      else assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
      assert.ok(reply.sources.length && !reply.showParts, report);
    }
  }
});

test("the Assistant distinguishes charging warnings at startup and in use", () => {
  const start = "My hybrid shows a charging system warning";
  assert.match(replayMechanicConversation([start, "The light goes out once the engine starts"], {})?.guidance.title ?? "", /startup sequence/);
  assert.equal(replayMechanicConversation([start, "It stays on while driving"], {})?.guidance.urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("My battery light does not go out while driving").urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("12V charging system warning: stop safely").urgency, "IMMEDIATE");
  assert.match(getConsumerGuidance("My EV shows a charging system warning").question ?? "", /which battery/i);
  assert.equal(getConsumerGuidance("P0301. The battery light came on while driving.").urgency, "IMMEDIATE");
  assert.match(getConsumerGuidance("My fully electric car shows a 12 volt battery charging system problem").nextChecks?.[0] ?? "", /fitted charging source/);
  assert.match(getConsumerGuidance("My EV traction battery gives conflicting battery test results").question ?? "", /which battery/i);
  assert.notEqual(getConsumerGuidance("My battery light goes out with the engine running").urgency, "IMMEDIATE");
});

test("terminal drop and battery load reports retain the measurement context", () => {
  assert.match(getConsumerGuidance("I measured 0.3 V between the battery post and clamp while cranking").nextChecks?.[0] ?? "", /one post and its own clamp/);
  const measured = "My flooded 12V battery measured 12.6 V at the posts at rest.";
  assert.match(replayMechanicConversation([measured, "But the battery failed the load test"], {})?.guidance.title ?? "", /reconcile/i);
  assert.doesNotMatch(getConsumerGuidance(measured, "The battery never failed the load test").title, /reconcile/i);
  assert.equal(getConsumerGuidance("There is smoke coming from the battery. Battery terminal voltage drop.").urgency, "IMMEDIATE");
});

test("ranking a terminal contact needs a verified same-pole drop under the specified load", () => {
  const input = { familyId: "battery-terminal-voltage-drop", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const cause = startingChargingEvidence["battery-terminal-voltage-drop"].hypotheses[0];
  const result = cause.supports[0];
  const spec = result.measurementRequirement!;
  const reading = { ...spec.readings[0], value: 0.3, limit: 0.1, limitReference: "fixture: matched terminal/load" };
  const finding = { id: result.id, provenance: "VERIFIED_TEST", testConditions: result.requiredTestConditions!, measurement: { conditions: spec.conditions, readings: [reading] } } as const;
  for (const incomplete of [{ ...finding, provenance: "REPORTED" as const }, { ...finding, measurement: { ...finding.measurement, conditions: ["specified-load-applied"] } },
    { ...finding, measurement: { ...finding.measurement, readings: [{ ...reading, limitReference: "" }] } }]) {
    assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
  }
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [finding] }).candidates[0]?.id, cause.id);
});
