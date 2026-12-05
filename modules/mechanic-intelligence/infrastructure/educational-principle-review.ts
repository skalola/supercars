import type { Prisma, PrismaClient } from "@prisma/client";

type ReviewDb = Pick<PrismaClient, "mechanicEducationalPrinciple">;
const permitted = { active: true, organizationId: null, sourceType: "EDUCATIONAL_CHAPTER",
  approvedUses: { has: "INTERNAL_KNOWLEDGE_REVIEW" } };
const select = { key: true, statement: true, condition: true, limitation: true, locator: true, taskIds: true,
  source: { select: { code: true, revision: true, url: true, license: true, rightsReference: true } } } as const;

export function readChapterClaimForReview(db: ReviewDb, locator: { sourceCode: string; revision: string; key: string }) {
  const { sourceCode, revision, key } = locator;
  return db.mechanicEducationalPrinciple.findFirst({
    where: { key, source: { ...permitted, code: sourceCode, revision } }, select,
  });
}

// Direct links take priority. A related principle is review evidence only and earns no task coverage.
export async function readTaskPrinciplesForReview(db: ReviewDb, task: { id: string; principles: readonly string[] }) {
  const options = { select, take: 4, orderBy: [{ source: { code: "asc" } }, { key: "asc" }] } satisfies Prisma.MechanicEducationalPrincipleFindManyArgs;
  const direct = await db.mechanicEducationalPrinciple.findMany({
    where: { taskIds: { has: task.id }, source: permitted }, ...options,
  });
  if (direct.length) return { basis: "DIRECT" as const, claims: direct };
  const claims = task.principles.length ? await db.mechanicEducationalPrinciple.findMany({
    where: { principle: task.principles[0], source: permitted }, ...options,
  }) : [];
  return { basis: claims.length ? "ANALOGY" as const : "NONE" as const, claims };
}
