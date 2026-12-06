import type { VehicleResolutionCandidate } from "@/modules/vehicle-resolution/domain/contracts";
import type { MechanicEvidence, MechanicRecommendation, ReportedSymptom } from "../../domain/contracts";
import { adjacentPublished } from "./retrieval";

export async function reviewedInspections(
  vehicle: VehicleResolutionCandidate,
  symptoms: ReportedSymptom[],
  tenant: string,
) {
  const recommendations: MechanicRecommendation[] = [];
  const evidence: MechanicEvidence[] = [];
  if (vehicle.match === "PARTIAL") return { recommendations, evidence };
  const keys = symptoms.flatMap((item) => {
    const code = item.code.trim().toLowerCase();
    return /^[a-z0-9-]{1,80}$/.test(code) ? ["symptom:" + code, "code:" + code.toUpperCase()] : [];
  });
  const edges = await adjacentPublished(keys, ["CHECKED_BY"], {
    channel: "B2B_API",
    tenant,
    modelId: vehicle.modelId,
  });
  for (const edge of edges) {
    // Free-text conditions require human interpretation. Only unconditional inspections can be actionable here.
    if (edge.conditions.length) continue;
    evidence.push({
      id: edge.id,
      sourceType: "TRUSTED_REFERENCE",
      sourceName: [edge.name, edge.revision, edge.locator].join(" · "),
      sourceUrl: edge.url,
      usageRights: "PERMITTED",
      verificationStatus: "REVIEWED",
      capturedAt: edge.publishedAt,
    });
    recommendations.push({
      code: edge.object,
      kind: "SUGGESTED_INSPECTION",
      status: "ACTIONABLE",
      priority: "LOW",
      title: edge.statement,
      explanation: "Suggested inspection for the reported symptom.",
      confidence: "MEDIUM",
      evidenceIds: [edge.id],
      inspectionRuleIds: [edge.id],
      unresolvedAttributes: [],
      componentIds: [],
      serviceProcedureIds: [],
      relatedPartTypeIds: [],
    });
  }
  return { recommendations, evidence };
}

import { evaluatePartFitment, type FitmentPart } from "@/modules/parts-intelligence/domain/fitment";

/** Follow only documented links. A catalog supersession points from the newer part to the older one. */
export async function verifiedOperationParts(
  operation: string,
  part: FitmentPart,
  vehicle: VehicleResolutionCandidate,
  tenant: string,
  lookup: (id: string) => Promise<FitmentPart | null>,
) {
  if (vehicle.match === "PARTIAL" || evaluatePartFitment({ vehicle, part }).status !== "VERIFIED_COMPATIBLE")
    return [];
  const context = { channel: "B2B_API" as const, tenant, modelId: vehicle.modelId };
  const key = "product:" + part.id;
  const needs = await adjacentPublished(["operation:" + operation], ["REQUIRES"], context);
  const requirement = needs.find(
    (row) =>
      !row.conditions.length &&
      (row.object === key || (!!part.componentTypeId && row.object === "component:" + part.componentTypeId)),
  );
  if (!requirement) return [];
  const citation = (row: typeof requirement) => ({
    id: row.id,
    source: row.name,
    revision: row.revision,
    locator: row.locator,
  });
  const direct = evaluatePartFitment({ vehicle, part });
  const result = [
    {
      relationship: "REQUIRES",
      part: direct.part,
      fitmentEvidenceIds: direct.matchedAssertionIds,
      sources: [citation(requirement)],
    },
  ];
  const [interchange, newer] = await Promise.all([
    adjacentPublished([key], ["INTERCHANGES_WITH"], context),
    adjacentPublished([key], ["SUPERSEDES"], context, "in"),
  ]);
  const seen = new Set([key]);
  for (const link of [...interchange, ...newer].slice(0, 6)) {
    if (result.length >= 4) break;
    const target = link.predicate === "SUPERSEDES" ? link.subject : link.object;
    if (link.conditions.length || seen.has(target) || !target.startsWith("product:")) continue;
    seen.add(target);
    const next = await lookup(target.slice(8));
    if (!next) continue;
    const fit = evaluatePartFitment({ vehicle, part: next });
    if (fit.status === "VERIFIED_COMPATIBLE")
      result.push({
        relationship: link.predicate,
        part: fit.part,
        fitmentEvidenceIds: fit.matchedAssertionIds,
        sources: [citation(requirement), citation(link)],
      });
  }
  return result;
}
