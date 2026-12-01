import type { PrismaClient } from "@prisma/client";
import type { VehicleResolutionCandidate } from "@/modules/vehicle-resolution/domain/contracts";
import type { MechanicAssistantProfile } from "../domain/assistant-profiles";
import type { MechanicRecommendation, ReportedSymptom, VehicleConfigurationReference } from "../domain/contracts";
import { rankMechanicSources, type MechanicEvidenceAccess, type MechanicSourceUse } from "../domain/source-access";
import type { MechanicKnowledgeBundle } from "../domain/knowledge-bundle";

export async function readReviewedMechanicKnowledge(db: PrismaClient, input: {
  profile: MechanicAssistantProfile;
  organizationId: string | null;
  use: Exclude<MechanicSourceUse, "TRAINING">;
  vehicle: VehicleResolutionCandidate;
  configuration?: VehicleConfigurationReference;
  confirmedEquipmentCodes?: readonly string[];
  symptoms: readonly ReportedSymptom[];
  now?: Date;
}) {
  const { vehicle, profile, organizationId, use, symptoms, now = new Date() } = input;
  const none = { recommendations: [], evidence: [] };
  const year = vehicle.year;
  if (year === null || vehicle.match === "PARTIAL" || (profile.makeSlug && profile.makeSlug !== vehicle.makeSlug)) return none;
  const configuration = input.configuration;
  if (configuration && (configuration.makeId !== vehicle.makeId || configuration.modelId !== vehicle.modelId || configuration.year !== year)) return none;
  const symptomCodes = [...new Set(symptoms.map(({ code }) => code.trim().toLowerCase()).filter((code) => /^[a-z0-9][a-z0-9-]{0,79}$/.test(code)))].slice(0, 20);
  if (!symptomCodes.length) return none;

  const region = configuration?.region ?? null;
  const variantId = configuration?.variantId ?? null;
  const rules = await db.mechanicDiagnosticRule.findMany({
    where: {
      modelId: vehicle.modelId, yearFrom: { lte: year }, yearTo: { gte: year },
      symptomCode: { in: symptomCodes }, reviewedAt: { lte: now }, validUntil: { gt: now },
      AND: [{ OR: [{ marketCode: null }, { marketCode: region }] }, { OR: [{ variantId: null }, { variantId }] }],
      source: { active: true, approvedUses: { has: use }, OR: [{ organizationId: null }, ...(organizationId ? [{ organizationId }] : [])] },
    },
    orderBy: [{ reviewedAt: "desc" }, { id: "asc" }],
    take: 51,
    select: {
      id: true, code: true, kind: true, priority: true, title: true, verificationCheck: true, marketCode: true,
      variantId: true, equipmentCodes: true, validUntil: true, reviewedAt: true, evidenceLocator: true,
      source: { select: { id: true, revision: true, name: true, sourceType: true, url: true, approvedUses: true, organizationId: true } },
    },
  });
  if (rules.length > 50) return none;

  const eligible = rules.filter((rule) => rule.equipmentCodes.every((code) => input.confirmedEquipmentCodes?.includes(code)));
  const sources: MechanicEvidenceAccess[] = eligible.map((rule) => ({
    evidence: {
      id: rule.id, sourceType: rule.source.sourceType as MechanicKnowledgeBundle["source"]["sourceType"],
      sourceName: `${rule.source.name} · ${rule.source.revision} · ${rule.evidenceLocator}`, sourceUrl: rule.source.url,
      usageRights: "PERMITTED", verificationStatus: "REVIEWED", capturedAt: rule.reviewedAt,
    },
    approvedUses: rule.source.approvedUses as MechanicSourceUse[],
    access: rule.source.organizationId ? { kind: "ORGANIZATION", organizationId: rule.source.organizationId } : { kind: "PUBLIC" },
    makeSlugs: [vehicle.makeSlug], modelIds: [vehicle.modelId], marketCodes: rule.marketCode ? [rule.marketCode] : null,
    variantIds: rule.variantId ? [rule.variantId] : null, years: null, validUntil: rule.validUntil,
  }));
  const ranked = rankMechanicSources(sources, { profile, use, organizationId, now, makeSlug: vehicle.makeSlug,
    vehicle: { modelId: vehicle.modelId, variantId, region, year } });
  const byId = new Map(eligible.map((rule) => [rule.id, rule]));
  const selected = ranked.flatMap(({ evidence }) => {
    const rule = byId.get(evidence.id);
    if (!rule || !["POSSIBLE_CAUSE", "SUGGESTED_INSPECTION"].includes(rule.kind)
      || !["LOW", "MEDIUM", "HIGH", "IMMEDIATE"].includes(rule.priority)) return [];
    return [{ evidence, rule }];
  });
  const counts = new Map<string, number>();
  for (const { rule } of selected) counts.set(rule.code, (counts.get(rule.code) ?? 0) + 1);
  const nonconflicting = selected.filter(({ rule }) => counts.get(rule.code) === 1).slice(0, 12);
  return {
    recommendations: nonconflicting.map(({ rule, evidence }): MechanicRecommendation => ({
      code: rule.code, kind: rule.kind as "POSSIBLE_CAUSE" | "SUGGESTED_INSPECTION",
      status: "ACTIONABLE", priority: rule.priority as MechanicRecommendation["priority"],
      title: rule.title, explanation: rule.verificationCheck, confidence: "MEDIUM",
      evidenceIds: [evidence.id], inspectionRuleIds: [rule.id],
      unresolvedAttributes: [], serviceProcedureIds: [], componentIds: [], relatedPartTypeIds: [],
    })),
    evidence: nonconflicting.map(({ evidence }) => evidence),
  };
}
