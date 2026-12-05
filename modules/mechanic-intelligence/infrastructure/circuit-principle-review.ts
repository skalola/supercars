import type { PrismaClient } from "@prisma/client";
import { retrieveCircuitPrinciple, type CircuitApplication } from "../domain/circuit-principle";

export async function readCircuitPrincipleForReview(db: Pick<PrismaClient, "mechanicEducationalPrinciple">, id: CircuitApplication) {
  const { application, principle } = retrieveCircuitPrinciple(id);
  const { sourceCode, revision, key } = principle.reviewClaim;
  const evidence = await db.mechanicEducationalPrinciple.findFirst({
    where: { key, source: { code: sourceCode, revision, active: true, organizationId: null,
      sourceType: "EDUCATIONAL_CHAPTER", approvedUses: { has: "INTERNAL_KNOWLEDGE_REVIEW" } } },
    select: { key: true, statement: true, condition: true, limitation: true, locator: true, taskIds: true,
      source: { select: { code: true, revision: true, url: true, license: true, rightsReference: true } } },
  });
  return { component: application.component, task: application.taskId, principleId: principle.id, evidence,
    directlyMappedByChapter: evidence?.taskIds.includes(application.taskId) ?? false };
}
