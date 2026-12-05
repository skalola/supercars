import type { PrismaClient } from "@prisma/client";
import { retrieveCircuitPrinciple, type CircuitApplication } from "../domain/circuit-principle";

import { readChapterClaimForReview } from "./educational-principle-review";

type ReviewDb = Pick<PrismaClient, "mechanicEducationalPrinciple">;

export async function readCircuitPrincipleForReview(db: ReviewDb, id: CircuitApplication) {
  const { application, principle } = retrieveCircuitPrinciple(id);
  const evidence = await readChapterClaimForReview(db, principle.reviewClaim);
  return { component: application.component, task: application.taskId, principleId: principle.id, evidence,
    directlyMappedByChapter: evidence?.taskIds.includes(application.taskId) ?? false };
}
