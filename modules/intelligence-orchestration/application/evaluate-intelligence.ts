import { evaluateMaintenanceTiming } from "../domain/maintenance-timing";
import { applyMechanicRecommendationPolicy } from "@/modules/mechanic-intelligence/domain/recommendation-policy";
import { evaluatePartFitment } from "@/modules/parts-intelligence/domain/fitment";
import type { VehicleResolution, VehicleResolutionCandidate } from "@/modules/vehicle-resolution/domain/contracts";
import { INTELLIGENCE_EVALUATION_VERSION, type IntelligenceEvaluation, type IntelligenceEvaluationRequest, type IntelligenceRepositories } from "../domain/contracts";
import { hasCommercialBenchmarkGate } from "../domain/benchmark-gate";
import { capabilityAllowed, type AgentIntent } from "../domain/agent-capability-policy";
import { MECHANIC_GENERAL_PROFILES, type MechanicAssistantProfile, type MechanicCapability } from "@/modules/mechanic-intelligence/domain/assistant-profiles";

const commercialDispatch = {
  SERVICE: { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, intent: "MAINTENANCE", capability: "EVALUATE_MAINTENANCE" },
  MECHANIC: { profile: MECHANIC_GENERAL_PROFILES.SERVICE_SHOP, intent: "DIAGNOSIS", capability: "ASSESS_SYMPTOM" },
  PARTS: { profile: MECHANIC_GENERAL_PROFILES.PARTS_RETAILER, intent: "FITMENT", capability: "CHECK_FITMENT" },
} as const satisfies Record<IntelligenceEvaluationRequest["product"], { profile: MechanicAssistantProfile; intent: AgentIntent; capability: MechanicCapability }>;

export async function evaluateCommercialIntelligence({
  request,
  resolution,
  repositories,
}: {
  request: IntelligenceEvaluationRequest;
  resolution: VehicleResolution;
  repositories: IntelligenceRepositories;
}): Promise<IntelligenceEvaluation | { error: "VEHICLE_NOT_RESOLVED" | "PART_ID_REQUIRED" | "PART_NOT_FOUND" }> {
  const vehicle = resolution.candidate;
  if (!vehicle) return { error: "VEHICLE_NOT_RESOLVED" };
  if (!hasCommercialBenchmarkGate(request.product)) return base({
    request, resolution, vehicle, disposition: "ABSTAIN", codes: ["BENCHMARK_GATE_NOT_MET"], recommendations: [], fitment: null,
    evidence: [], unresolvedAttributes: ["independentlyValidatedBenchmark"],
  });
  const dispatch = commercialDispatch[request.product];
  if (!capabilityAllowed({ ...dispatch, grants: [dispatch.capability] }, dispatch.capability)) return base({
    request, resolution, vehicle, disposition: "ABSTAIN", codes: ["CAPABILITY_NOT_ALLOWED"], recommendations: [], fitment: null, evidence: [], unresolvedAttributes: [],
  });
  if (request.product === "SERVICE") return evaluateService(request, resolution, vehicle, repositories);
  if (request.product === "MECHANIC") return evaluateMechanic(request, resolution, vehicle, repositories);
  if (!request.partId) return { error: "PART_ID_REQUIRED" };
  const part = await repositories.fitmentPart(request.partId, vehicle);
  if (!part) return { error: "PART_NOT_FOUND" };
  const fitment = evaluatePartFitment({ vehicle, part });
  const actionable = fitment.status === "VERIFIED_COMPATIBLE" || fitment.status === "CONDITIONALLY_COMPATIBLE";
  return base({
    request, resolution, vehicle,
    disposition: actionable ? "ACTION" : fitment.status === "INCOMPATIBLE" ? "REJECT" : "ABSTAIN",
    codes: [fitment.status], fitment, recommendations: [],
    evidence: fitment.evidence.map((item) => ({
      id: item.id, sourceType: "PART_MANUFACTURER" as const, sourceName: item.source,
      sourceUrl: null, usageRights: "UNKNOWN" as const, verificationStatus: confidenceStatus(item.confidence), capturedAt: new Date(0),
    })),
    unresolvedAttributes: fitment.unresolvedAttributes,
  });
}

async function evaluateService(request: IntelligenceEvaluationRequest, resolution: VehicleResolution, vehicle: VehicleResolutionCandidate, repositories: IntelligenceRepositories) {
  const rules = (await repositories.maintenanceRules(vehicle)).filter((rule) =>
    rule.evidence.usageRights === "PERMITTED"
    && (rule.evidence.verificationStatus === "VERIFIED" || rule.evidence.verificationStatus === "REVIEWED"));
  if (rules.length === 0) return base({
    request, resolution, vehicle, disposition: "ABSTAIN", codes: ["INSUFFICIENT_MAINTENANCE_KNOWLEDGE"], recommendations: [], fitment: null,
    evidence: [], unresolvedAttributes: ["maintenanceRules"],
  });
  const recommendations = rules.flatMap((rule) => {
    const timing = evaluateMaintenanceTiming(rule, { mileage: request.mileage, serviceRecords: request.serviceRecords ?? [], now: new Date() });
    if (!timing.interval) return [];
    const scheduleOnly = timing.status === "SCHEDULE_ONLY";
    return [{
      code: scheduleOnly ? "MAINTENANCE_SCHEDULE_ONLY" : timing.status === "DUE" ? "MAINTENANCE_DUE" : timing.status === "DUE_SOON" ? "MAINTENANCE_DUE_SOON" : "MAINTENANCE_UPCOMING",
      kind: scheduleOnly ? "HISTORY_GAP" as const : timing.status === "DUE" ? "REQUIRED_MAINTENANCE" as const : "UPCOMING_MAINTENANCE" as const,
      status: scheduleOnly ? "NEEDS_INFORMATION" as const : "ACTIONABLE" as const,
      priority: normalizePriority(rule.priority),
      title: rule.serviceName,
      explanation: scheduleOnly ? `Documented interval: ${timing.interval}. ${timing.conflictingHistory ? "Service records or odometer readings conflict. Confirm the history before declaring service due." : "Previous service or mileage is unknown, so due status cannot be established."}`
        : `Documented interval: ${timing.interval}.`,
      confidence: mechanicConfidence(rule.evidence), evidenceIds: [rule.evidence.id],
      unresolvedAttributes: scheduleOnly ? ["serviceHistory"] : [], inspectionRuleIds: [], serviceProcedureIds: [], componentIds: [], relatedPartTypeIds: scheduleOnly ? [] : rule.relatedPartTypeIds,
    }];
  });
  return base({
    request, resolution, vehicle, disposition: recommendations.some(({ status }) => status === "ACTIONABLE") ? "ACTION" : "ABSTAIN",
    codes: recommendations.length ? recommendations.map((item) => item.code) : ["NO_APPLICABLE_SERVICE"],
    recommendations, fitment: null, evidence: rules.map((rule) => rule.evidence),
    unresolvedAttributes: [...new Set(recommendations.flatMap((recommendation) => recommendation.unresolvedAttributes))],
  });
}

/** Shared policy evaluation, also exercised offline by reviewed-knowledge fixtures. */
export async function evaluateMechanic(request: IntelligenceEvaluationRequest, resolution: VehicleResolution, vehicle: VehicleResolutionCandidate, repositories: IntelligenceRepositories) {
  const symptoms = request.symptoms ?? [];
  if (symptoms.length === 0) return base({
    request, resolution, vehicle, disposition: "ABSTAIN", codes: ["SYMPTOM_OR_FINDING_REQUIRED"], recommendations: [], fitment: null,
    evidence: [], unresolvedAttributes: ["symptoms"],
  });
  const proposed = await repositories.mechanicRecommendations(vehicle, symptoms);
  const accepted = proposed.recommendations.flatMap((recommendation) => {
    const decision = applyMechanicRecommendationPolicy({ recommendation, evidence: proposed.evidence, findings: request.findings ?? [] });
    return decision.accepted ? [decision.recommendation] : [];
  });
  return base({
    request, resolution, vehicle, disposition: accepted.length ? "ACTION" : "ABSTAIN",
    codes: accepted.length ? accepted.map((item) => item.code) : ["INSUFFICIENT_MECHANICAL_KNOWLEDGE"],
    recommendations: accepted, fitment: null, evidence: proposed.evidence,
    unresolvedAttributes: accepted.length ? accepted.flatMap((item) => item.unresolvedAttributes) : ["verifiedInspectionKnowledge"],
  });
}

function base(input: Omit<IntelligenceEvaluation, "contractVersion" | "product" | "warnings"> & { request: IntelligenceEvaluationRequest; resolution: VehicleResolution }): IntelligenceEvaluation {
  return {
    contractVersion: INTELLIGENCE_EVALUATION_VERSION,
    product: input.request.product,
    disposition: input.disposition,
    vehicle: input.vehicle,
    codes: [...new Set(input.codes)],
    recommendations: input.recommendations,
    fitment: input.fitment,
    evidence: [...input.resolution.evidence, ...input.evidence],
    warnings: input.disposition === "ABSTAIN" ? ["The available evidence does not support an actionable conclusion."] : [],
    unresolvedAttributes: [...new Set([...input.resolution.unresolvedAttributes, ...input.unresolvedAttributes])],
  };
}

function normalizePriority(value: string): "LOW" | "MEDIUM" | "HIGH" | "IMMEDIATE" {
  if (value === "REQUIRED") return "HIGH";
  if (value === "INSPECT") return "MEDIUM";
  return "LOW";
}

function mechanicConfidence(evidence: import("@/modules/mechanic-intelligence/domain/contracts").MechanicEvidence) {
  if (evidence.verificationStatus === "VERIFIED") return "VERIFIED" as const;
  if (evidence.verificationStatus === "REVIEWED") return "MEDIUM" as const;
  return "LOW" as const;
}

function confidenceStatus(value: string): "VERIFIED" | "REVIEWED" | "NEEDS_REVIEW" {
  return /^(VERIFIED|CONFIRMED|HIGH|OEM)$/i.test(value) ? "VERIFIED" : value === "MEDIUM" ? "REVIEWED" : "NEEDS_REVIEW";
}
