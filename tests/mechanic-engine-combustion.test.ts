import assert from "node:assert/strict";
import test from "node:test";
import { getConsumerGuidance } from "@/modules/mechanic-intelligence/domain/consumer-guidance";
import { engineCombustionEvidence } from "@/modules/mechanic-intelligence/domain/engine-combustion-evidence";
import { getEngineCombustionGuidance } from "@/modules/mechanic-intelligence/domain/engine-combustion-guidance";
import { replayMechanicConversation } from "@/modules/mechanic-intelligence/domain/diagnostic-investigation";
import { rankDiagnosticHypotheses } from "@/modules/mechanic-intelligence/domain/rank-diagnostic-hypotheses";
import { retrieveDiagnosticFamily } from "@/modules/mechanic-intelligence/domain/retrieve-diagnostic-family";

test("engine families are retrievable and distinguish qualified findings from reported symptoms", () => {
  for (const [id, family] of Object.entries(engineCombustionEvidence)) {
    assert.equal(retrieveDiagnosticFamily([family.symptomVariants[0]], ["engine-combustion"])?.id, id);
    assert.equal(family.reviewTrack, "OWNER_TEST");
    for (const hypothesis of family.hypotheses) {
      for (const result of [...hypothesis.supports, ...hypothesis.contradicts]) {
        assert.ok(result.requiresVerifiedTest && result.requiredTestConditions!.length >= 3, result.id);
      }
    }
  }
});

test("symptom inquiries surface the checks authored for the reported engine condition", () => {
  for (const [message, evidence] of [
    ["Our engine misfires at idle when warm", /same bank at warm idle/i],
    ["My engine misfires going uphill", /one component at a time/i],
    ["I get random misfires on several cylinders", /per-cylinder counts/i],
    ["My car turns over but won’t start", /controller sees engine speed/i],
    ["The engine stalls at idle", /commanded speed/i],
    ["Shop says one cylinder has low compression", /valve leak from leakage past the piston/i],
    ["My gasoline engine pings going uphill", /same rating scale/i],
  ] as const) {
    const answer = getConsumerGuidance(message);
    assert.match(answer.nextChecks?.join(" ") ?? "", evidence, message);
    assert.ok(answer.sources.length && !answer.showParts);
  }
});

test("engine-specific checks respect reported architecture, revisions and safety priority", () => {
  for (const message of ["my diesel has spark knock", "all-electric car stalls at idle", "no spark knock",
    "spark knock was ruled out", "what is spark knock?"]) {
    assert.equal(getEngineCombustionGuidance(message), undefined, message);
  }
  const revised = getConsumerGuidance("My car misfires at warm idle.", "Correction: it misfires under load.");
  assert.match(revised.title, /under engine load/i);
  const coded = getConsumerGuidance("P0301, my car misfires going uphill");
  assert.match(coded.title, /P0301/);
  assert.match(coded.nextChecks?.[0] ?? "", /load, speed and cylinder counts/i);
  assert.match(coded.question ?? "", /flashing/i);
  assert.equal(replayMechanicConversation(["P0301, misfire under load", "The check engine light is flashing"], {})?.guidance.urgency, "IMMEDIATE");
  assert.equal(getConsumerGuidance("It cranks without starting and I smell raw gasoline").urgency, "IMMEDIATE");
});

test("a low compression report needs a qualified leakage path before ranking a sealing fault", () => {
  const input = { familyId: "low-cylinder-compression", safety: "UNDETERMINED", architecture: "GASOLINE", requirements: "CONFIRMED" } as const;
  const measured = {
    id: "valve-sealing-loss-supported", provenance: "VERIFIED_TEST",
    testConditions: ["cylinder-identified", "compression-test-setup-validated", "applicable-leakage-test-performed", "valve-sealing-loss-confirmed-by-applicable-test"],
  } as const;
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [{ ...measured, provenance: "REPORTED" }] }).status, "INSUFFICIENT_EVIDENCE");
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [{ ...measured, testConditions: ["cylinder-identified"] }] }).status, "INSUFFICIENT_EVIDENCE");
  assert.equal(rankDiagnosticHypotheses({ ...input, findings: [measured] }).candidates[0]?.id, "valve-sealing-loss");
});
