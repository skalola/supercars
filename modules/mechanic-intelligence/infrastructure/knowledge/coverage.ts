import { prisma } from "@/lib/prisma";
import { automotiveCompetencyCoverage } from "../../domain/automotive-competencies";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { mechanic100Plan } from "../../domain/mechanic-100-plan";

// Count distinct identifiers so additional edges for a single topic cannot inflate coverage.
export async function knowledgeCoverage() {
  const rows = await prisma.$queryRaw<
    {
      id: string;
      substantive: boolean;
      authorized: boolean;
      reviewed: boolean;
      consumer: boolean;
      enterprise: boolean;
    }[]
  >`
    SELECT token AS id, bool_or(a.predicate<>'INDEXED_BY') AS substantive, bool_or('INTERNAL_KNOWLEDGE_REVIEW'=ANY(s."approvedUses")) AS authorized,
    bool_or(a.status IN ('APPROVED','PUBLISHED')) AS reviewed,
    bool_or(a.status='PUBLISHED' AND a.affirmed AND 'CONSUMER_DISPLAY'=ANY(a.uses) AND 'CONSUMER_DISPLAY'=ANY(s."approvedUses") AND s."organizationId" IS NULL) AS consumer,
    bool_or(a.status='PUBLISHED' AND a.affirmed AND 'B2B_API'=ANY(a.uses) AND 'B2B_API'=ANY(s."approvedUses")) AS enterprise
    FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
    CROSS JOIN LATERAL unnest(a.competencies || ARRAY[a.subject,a.object]) AS token
    WHERE s.active AND a.status IN ('PENDING','APPROVED','PUBLISHED') GROUP BY token`;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const group = (label: string, ids: string[], direct = false) => {
    const details = ids.map((id) => {
      const match = byId.get(id);
      const row = match && (!direct || match.substantive) ? match : undefined;
      return {
        id,
        represented: !!row,
        authorized: !!row?.authorized,
        reviewed: !!row?.reviewed,
        consumer: !!row?.consumer,
        enterprise: !!row?.enterprise,
      };
    });
    const count = (key: "represented" | "authorized" | "reviewed" | "consumer" | "enterprise") =>
      details.filter((r) => r[key]).length;
    return {
      label,
      total: ids.length,
      represented: count("represented"),
      authorized: count("authorized"),
      reviewed: count("reviewed"),
      consumer: count("consumer"),
      enterprise: count("enterprise"),
      details,
    };
  };
  const taskIds = aseTaskCoverage().topics.flatMap((t) => t.tasks.map((task) => "task:" + task.id));
  return [
    ...automotiveCompetencyCoverage().domains.map((d) =>
      group(
        d.code,
        d.concepts.map((c) => c.id),
      ),
    ),
    group("A1–A8 task IDs (including index)", taskIds),
    group("A1–A8 task IDs with direct relationships", taskIds, true),
    group(
      "Mechanic 100",
      Object.values(mechanic100Plan)
        .flat()
        .map((id) => "family:" + id),
    ),
  ];
}
