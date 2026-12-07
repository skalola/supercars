import type { MechanicKnowledgeSource, Prisma } from "@prisma/client";
import { digest, type Proposal } from "./contracts";

// The caller holds the publication lock and verifies source bytes and current grants.
export async function publishVerifiedAssertion(
  tx: Prisma.TransactionClient,
  source: MechanicKnowledgeSource,
  row: Proposal,
  receipt: Record<string, unknown>,
  author: string,
  order: number,
  action: "IMPORT" | "ROLLBACK",
) {
  const currentHash = digest(row);
  const existing = await tx.mechanicAssertion.findUnique({
    where: { sourceId_digest: { sourceId: source.id, digest: currentHash } },
  });
  if (existing && existing.author !== author)
    throw Error("Assertion belongs to a different publication policy");
  if (action === "ROLLBACK" && existing?.status !== "SUPERSEDED")
    throw Error("Rollback requires a previously published superseded revision");
  if (existing?.status === "SUPERSEDED" && action !== "ROLLBACK") throw Error("Explicit rollback required");
  if (existing && ["REJECTED", "REVOKED"].includes(existing.status)) throw Error("Assertion was withdrawn");
  const peers = await tx.mechanicAssertion.findMany({
    where: {
      subject: row.subject,
      predicate: row.predicate,
      status: { in: ["PENDING", "APPROVED", "PUBLISHED"] },
      source: { active: true, OR: [{ organizationId: null }, { organizationId: source.organizationId }] },
    },
    include: { source: true },
  });
  const conflict = peers.some((p) => !p.affirmed || p.object !== row.object || p.statement !== row.statement);
  const status = conflict ? "QUARANTINED" : "PUBLISHED";
  const state = {
    status,
    reviewedAt: new Date(),
    reviewNote: JSON.stringify({ ...receipt, conflict }),
    publishedAt: conflict ? null : (existing?.publishedAt ?? new Date()),
  };
  if (!conflict) {
    const siblings = peers.filter(
      (p) =>
        p.id !== existing?.id &&
        p.source.code === source.code &&
        p.source.organizationId === source.organizationId &&
        p.author === author &&
        p.status === "PUBLISHED",
    );
    if (action === "IMPORT" && siblings.some((p) => p.revision > order))
      throw Error("Newer revision is active");
    await tx.mechanicAssertion.updateMany({
      where: { id: { in: siblings.map((p) => p.id) } },
      data: { status: "SUPERSEDED" },
    });
  }
  return tx.mechanicAssertion.upsert({
    where: { sourceId_digest: { sourceId: source.id, digest: currentHash } },
    create: { ...row, sourceId: source.id, author, digest: currentHash, revision: order, ...state },
    update: state,
  });
}
