import { prisma } from "@/lib/prisma";
import { knowledgeCoverage } from "./coverage";
export async function loadStudio(status: string, page: number, source?: string, concept?: string) {
  const [sources, rows, matrix, reports] = await Promise.all([
    prisma.mechanicKnowledgeSource.findMany({
      where: { active: true },
      orderBy: [{ code: "asc" }, { revision: "desc" }],
      select: { id: true, organizationId: true, code: true, revision: true, approvedUses: true },
    }),
    prisma.mechanicAssertion.findMany({
      where: {
        status,
        sourceId: source || undefined,
        ...(concept
          ? { OR: [{ competencies: { has: concept } }, { subject: concept }, { object: concept }] }
          : {}),
      },
      orderBy: { id: "asc" },
      skip: page * 50,
      take: 51,
      include: { source: { select: { name: true, rightsReference: true, organizationId: true } } },
    }),
    knowledgeCoverage(),
    prisma.mechanicKnowledgeReport.findMany({
      where: { state: "REPORTED" },
      take: 50,
      orderBy: { createdAt: "asc" },
    }),
  ]);
  const evidence = rows.length
    ? await prisma.mechanicAssertion.groupBy({
        by: ["subject", "predicate", "object", "affirmed", "scope", "sourceId"],
        where: {
          status: { in: ["PENDING", "APPROVED", "PUBLISHED"] },
          source: { active: true },
          OR: rows.map(({ subject, predicate, object }) => ({ subject, predicate, object })),
        },
        _count: true,
      })
    : [];
  const organizations = new Map(sources.map((s) => [s.id, s.organizationId]));
  const annotated = rows.map((row) => {
    const related = evidence.filter(
      (r) =>
        r.subject === row.subject &&
        r.predicate === row.predicate &&
        r.object === row.object &&
        (!organizations.get(r.sourceId) || organizations.get(r.sourceId) === row.source.organizationId) &&
        (r.scope === row.scope || r.scope === "general" || row.scope === "general"),
    );
    const count = (polarity: boolean) =>
      related.filter((r) => r.affirmed === polarity).reduce((n, r) => n + r._count, 0);
    return {
      ...row,
      opposing: count(!row.affirmed),
      matching: Math.max(
        0,
        count(row.affirmed) - (["PENDING", "APPROVED", "PUBLISHED"].includes(row.status) ? 1 : 0),
      ),
    };
  });
  return { sources, rows: annotated, matrix, reports };
}
