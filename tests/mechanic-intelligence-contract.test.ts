import assert from "node:assert/strict";
import test from "node:test";
import type { MechanicEvidence, MechanicRecommendation, TechnicianFinding } from "../modules/mechanic-intelligence/domain/contracts";
import { applyMechanicRecommendationPolicy, documentedHealthSummary } from "../modules/mechanic-intelligence/domain/recommendation-policy";

const evidence: MechanicEvidence = {
  id: "service-evidence",
  sourceType: "SERVICE_PROVIDER",
  sourceName: "Synthetic test workshop",
  sourceUrl: null,
  usageRights: "PERMITTED",
  verificationStatus: "VERIFIED",
  capturedAt: new Date("2026-11-29T00:00:00.000Z"),
};

function recommendation(overrides: Partial<MechanicRecommendation> = {}): MechanicRecommendation {
  return {
    code: "BRAKE_INSPECTION",
    kind: "SUGGESTED_INSPECTION",
    status: "ACTIONABLE",
    priority: "MEDIUM",
    title: "Inspect brake system",
    explanation: "Verify pad and rotor condition before recommending replacement.",
    confidence: "MEDIUM",
    evidenceIds: [evidence.id],
    unresolvedAttributes: [],
    inspectionRuleIds: ["brake-inspection"],
    serviceProcedureIds: [],
    componentIds: ["front-brakes"],
    relatedPartTypeIds: [],
    ...overrides,
  };
}

test("strong mechanic recommendations require resolvable evidence", () => {
  const missing = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ confidence: "HIGH", evidenceIds: [] }),
    evidence: [],
  });
  assert.equal(missing.accepted, false);

  const supported = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ confidence: "HIGH" }),
    evidence: [evidence],
  });
  assert.equal(supported.accepted, true);
});

test("possible causes require an inspection instead of presenting a diagnosis", () => {
  const decision = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ kind: "POSSIBLE_CAUSE", inspectionRuleIds: [] }),
    evidence: [evidence],
  });
  assert.equal(decision.accepted, false);
  if (!decision.accepted) assert.match(decision.reasons.join(" "), /verification inspection/i);
});

test("confirmed findings require technician confirmation and provider evidence", () => {
  const finding: TechnicianFinding = {
    id: "finding-1",
    componentId: "front-brakes",
    status: "CONFIRMED",
    description: "Front pads below documented replacement threshold.",
    providerName: "Synthetic test workshop",
    observedAt: new Date("2026-11-29T00:00:00.000Z"),
    evidenceIds: [evidence.id],
  };
  const withoutFinding = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ kind: "CONFIRMED_FINDING", confidence: "VERIFIED" }),
    evidence: [evidence],
  });
  assert.equal(withoutFinding.accepted, false);

  const confirmed = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ kind: "CONFIRMED_FINDING", confidence: "VERIFIED" }),
    evidence: [evidence],
    findings: [finding],
  });
  assert.equal(confirmed.accepted, true);
});

test("unresolved configuration converts an action into a request for information", () => {
  const decision = applyMechanicRecommendationPolicy({
    recommendation: recommendation({ unresolvedAttributes: ["brake rotor material"], priority: "IMMEDIATE" }),
    evidence: [evidence],
  });
  assert.equal(decision.accepted, true);
  if (decision.accepted) {
    assert.equal(decision.recommendation.status, "NEEDS_INFORMATION");
    assert.equal(decision.recommendation.priority, "HIGH");
  }
});

test("documented health never invents a mechanical health score", () => {
  const summary = documentedHealthSummary({ maintenanceStatus: "DUE", openInspectionCount: 1, unresolvedHistoryGaps: 2 });
  assert.equal(summary.mechanicalHealthScore, null);
  assert.match(summary.disclosure, /not a diagnosis/i);
});
