import { prisma } from "@/lib/prisma";
import { PILOT_OUTCOMES } from "@/modules/demand-recovery/domain/pilot-measurement";
import { assertGrants } from "./contracts";

// Operator-triggered import of one contract's structured outcome codes. No transcripts, customer details or financial terms.
export async function importEnterpriseOutcomes(sourceId: string, afterId?: string) {
  return prisma.$transaction(async (tx) => {
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: sourceId } });
    assertGrants(source, "STORE", "RECORD_OUTCOMES");
    const organizationId = source.organizationId;
    if (!organizationId) throw Error("Select an organization-specific source contract");
    const cursor = afterId
      ? await tx.enterpriseRecoveryOutcome.findFirstOrThrow({
          where: { id: afterId, organizationId },
          select: { recordedAt: true, id: true },
        })
      : undefined;
    const records = await tx.enterpriseRecoveryOutcome.findMany({
      where: {
        organizationId,
        outcome: { in: [...PILOT_OUTCOMES] },
        ...(cursor
          ? {
              OR: [
                { recordedAt: { gt: cursor.recordedAt } },
                { recordedAt: cursor.recordedAt, id: { gt: cursor.id } },
              ],
            }
          : {}),
      },
      select: { id: true, outcome: true, actorUserId: true },
      orderBy: [{ recordedAt: "asc" }, { id: "asc" }],
      take: 100,
    });
    const data = records.map((r) => ({
      sourceId,
      externalKey: r.id,
      recordedBy: r.actorUserId ?? "enterprise-outcome-adapter",
      kind: "ENTERPRISE_INQUIRY",
      subject: "operation:enterprise-parts-inquiry",
      object: "outcome:" + r.outcome.toLowerCase(),
    }));
    const existing = await tx.mechanicKnowledgeReport.findMany({
      where: { sourceId, externalKey: { in: data.map((d) => d.externalKey) } },
      select: { externalKey: true, object: true, kind: true, subject: true },
    });
    const byKey = new Map(existing.map((r) => [r.externalKey, r]));
    if (
      data.some((r) => {
        const old = byKey.get(r.externalKey);
        return old && (old.object !== r.object || old.subject !== r.subject || old.kind !== r.kind);
      })
    )
      throw Error("A stored outcome changed. Review the source records before continuing");
    const { count } = await tx.mechanicKnowledgeReport.createMany({ data, skipDuplicates: true });
    return { count, next: records.length === 100 ? records.at(-1)!.id : null };
  });
}
