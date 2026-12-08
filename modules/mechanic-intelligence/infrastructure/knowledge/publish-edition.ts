import { prisma } from "@/lib/prisma";
import { assertGrants, type Proposal } from "./contracts";
import { publishVerifiedAssertion } from "./publish-verified-assertion";

export function publishEdition(sourceId: string, records: {row: Proposal; receipt: Record<string, unknown>}[], policy: string, approvedUses: string[]) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const current = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: sourceId } });
    assertGrants(current, ...approvedUses);
    const published = [];
    for (const { row, receipt } of records) {
      const result = await publishVerifiedAssertion(tx, current, row, receipt, policy, 1, "IMPORT");
      published.push({ id: result.id, subject: row.subject, status: result.status });
    }
    return published;
  });
}
