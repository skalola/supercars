import type { PrismaClient } from "@prisma/client";
import { retrieveCircuitPrinciple, type CircuitApplication } from "../domain/circuit-principle";

type ReviewDb = Pick<PrismaClient, "mechanicEducationalPrinciple">;

export async function readChapterClaimForReview(db: ReviewDb, locator: { sourceCode: string; revision: string; key: string }) {
  const { sourceCode, revision, key } = locator;
  return db.mechanicEducationalPrinciple.findFirst({
    where: { key, source: { code: sourceCode, revision, active: true, organizationId: null,
      sourceType: "EDUCATIONAL_CHAPTER", approvedUses: { has: "INTERNAL_KNOWLEDGE_REVIEW" } } },
    select: { key: true, statement: true, condition: true, limitation: true, locator: true, taskIds: true,
      source: { select: { code: true, revision: true, url: true, license: true, rightsReference: true } } },
  });
}

export async function readCircuitPrincipleForReview(db: ReviewDb, id: CircuitApplication) {
  const { application, principle } = retrieveCircuitPrinciple(id);
  const evidence = await readChapterClaimForReview(db, principle.reviewClaim);
  return { component: application.component, task: application.taskId, principleId: principle.id, evidence,
    directlyMappedByChapter: evidence?.taskIds.includes(application.taskId) ?? false };
}
