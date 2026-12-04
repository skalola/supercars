import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { airAndBoostEvidence } from "@/modules/mechanic-intelligence/domain/air-and-boost-evidence";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";

test("air-and-boost inquiries retrieve distinct families and use their authored checks", () => {
  const examples = [
    ["high-load-lean-condition", "My car runs lean under acceleration"],
    ["boost-below-request", "Actual boost lower than requested"],
    ["boost-above-request", "The boost pressure above target warning came on"],
    ["intake-air-measurement-disagreement", "The MAF and MAP disagree"],
    ["throttle-response-delay", "My gas pedal responds late"],
  ] as const;
  for (const [id, report] of examples) {
    const family = airAndBoostEvidence[id];
    assert.equal(retrieveDiagnosticFamily([report], ["air-and-boost"])?.id, id, report);
    const reply = getConsumerGuidance(report);
    assert.equal(reply.nextChecks?.[0], family.checks[0].action, report);
    assert.ok(reply.sources.length && !reply.showParts);
  }
  assert.equal(retrieveDiagnosticFamily(["P0171 with rough idle"], ["air-and-boost"])?.id, "lean-at-idle");
});

test("saved code guidance preserves lean bank, boost direction, and pressure reference", () => {
  assert.match(getConsumerGuidance("P0174, lean under load").title, /bank 2/i);
  assert.match(getConsumerGuidance("P0174, lean under load").nextChecks?.[0] ?? "", /commanded and measured mixture/i);
  assert.match(getConsumerGuidance("P0171, rough at idle").nextChecks?.[0] ?? "", /fuel trims at idle/i);
  assert.match(getConsumerGuidance("P0299").nextChecks?.join(" ") ?? "", /absolute pressure/i);
  assert.match(getConsumerGuidance("P0234").nextChecks?.[0] ?? "", /command to reduce boost/i);
  assert.match(getConsumerGuidance("P0299 and P0234").nextChecks?.[0] ?? "", /each boost code separately/i);
  assert.match(getConsumerGuidance("P0068").nextChecks?.join(" ") ?? "", /different units/i);
  assert.match(getConsumerGuidance("P0101").title, /airflow.*range or performance/i);
  assert.match(getConsumerGuidance("My car is not naturally aspirated. P0234").title, /boost pressure above target/i);
  const revised = getConsumerGuidance("Boost above request", "Correction: actual boost lower than requested");
  assert.equal(revised.title, airAndBoostEvidence["boost-below-request"].title);
});

test("conflicting equipment asks for clarification and a flashing warning still takes priority", () => {
  for (const report of ["P0299 on my naturally aspirated car", "P0068 on my battery-electric car", "delayed throttle response on my cable-operated throttle"]) {
    assert.match(getConsumerGuidance(report).question ?? "", /powertrain/i);
    assert.match(getConsumerGuidance(report).nextChecks?.[0] ?? "", /check the powertrain description/i);
  }
  assert.equal(replayMechanicConversation(["P0234 on my naturally aspirated car", "The check engine light is flashing"], {})?.guidance.urgency, "IMMEDIATE");
});

test("ranking needs verified, reference-matched pressure evidence for a boost control fault", () => {
  const input = { familyId: "boost-above-request", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const sample = airAndBoostEvidence["boost-above-request"].hypotheses[0].supports[0];
  const conditions = sample.requiredTestConditions!;
  const finding = { id: sample.id, provenance: "VERIFIED_TEST", testConditions: conditions } as const;
  const incomplete = { ...finding, testConditions: conditions.filter((id) => id !== "same-pressure-units-and-reference") };
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [incomplete] }).status, "INSUFFICIENT_EVIDENCE");
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [{ ...finding, provenance: "REPORTED" }] }).status, "INSUFFICIENT_EVIDENCE");
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [finding] }).candidates[0]?.id, "boost-regulation-cannot-reduce-pressure");
});
