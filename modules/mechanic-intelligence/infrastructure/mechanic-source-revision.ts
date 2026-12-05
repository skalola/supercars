import type { Prisma } from "@prisma/client";

/** Called inside the import transaction to serialize revision checks and publication. */
export async function checkMechanicSourceRevision(tx: Prisma.TransactionClient, source: { code: string; revision: string }, digest: string, supersedes?: string | null) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mechanic-knowledge:${source.code}`}))`;
  const existing = await tx.mechanicKnowledgeSource.findUnique({
    where: { code_revision: source }, select: { id: true, digest: true, active: true },
  });
  if (existing) {
    if (existing.digest !== digest) throw new Error("This source revision already has different content.");
    return existing;
  }
  const active = await tx.mechanicKnowledgeSource.findFirst({
    where: { code: source.code, active: true }, select: { id: true, revision: true, sourceType: true },
  });
  if (supersedes && (active?.revision !== supersedes || active.sourceType !== "EDUCATIONAL_CHAPTER")) {
    throw new Error("The expected educational chapter is no longer active.");
  }
  if (active && supersedes) {
    await tx.mechanicKnowledgeSource.update({ where: { id: active.id }, data: { active: false } });
  } else if (active) {
    throw new Error("Retire the existing active source revision before publishing the replacement.");
  }
  return null;
}
