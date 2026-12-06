import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { aseTaskCoverage } from "@/modules/benchmarking/domain/ase-foundation";
import { getAutomotiveCompetency } from "../../domain/automotive-competencies";
import { getMechanic100Family } from "../../domain/mechanic-100";
import { VEHICLE_SYSTEM_KNOWLEDGE } from "../../domain/vehicle-system-knowledge";
import { diagnosticSkill } from "../../domain/diagnostic-skill";
import { MECHANIC_ARCHITECTURES } from "../../domain/mechanic-100-family";
import { assertGrants, digest, normalized, reportContract, sourceContract, type Proposal } from "./contracts";

export async function registerSource(raw: unknown) {
  const data = sourceContract.parse(raw);
  data.approvedUses = [...new Set(data.approvedUses)].sort();
  if (!data.approvedUses.includes("STORE")) throw Error("An explicit storage grant is required");
  if (data.organizationId)
    await prisma.enterpriseOrganization.findUniqueOrThrow({
      where: { id: data.organizationId },
      select: { id: true },
    });
  const hash = digest(data);
  const source = await prisma.mechanicKnowledgeSource.upsert({
    where: { code_revision: { code: data.code, revision: data.revision } },
    create: { ...data, digest: hash, sourceType: "GRAPH_SOURCE" },
    update: {},
  });
  if (source.digest !== hash) throw Error("Source revision already exists with different rights or metadata");
  return source;
}

async function validateReferences(tx: Prisma.TransactionClient, claims: Proposal[]) {
  const refs = new Set(
    claims.flatMap((c) => [c.subject, c.object, c.scope, ...c.competencies.map((id) => "competency:" + id)]),
  );
  const ids = (prefix: string) =>
    [...refs].filter((r) => r.startsWith(prefix + ":")).map((r) => r.slice(prefix.length + 1));
  for (const id of ids("competency")) if (!getAutomotiveCompetency(id)) throw Error("Unknown competency: " + id);
  if (ids("task").length) {
    const valid = new Set(aseTaskCoverage().topics.flatMap((topic) => topic.tasks.map((task) => task.id)));
    if (ids("task").some((id) => !valid.has(id))) throw Error("Unknown task identifier");
  }
  for (const id of ids("family")) if (!getMechanic100Family(id)) throw Error("Unknown family: " + id);
  for (const id of ids("architecture"))
    if (!MECHANIC_ARCHITECTURES.some(value => value === id)) throw Error("Unknown architecture");
  for (const claim of claims.filter(c => c.predicate === "VALIDATED_PATHWAY")) {
    const skill = diagnosticSkill(claim.subject.slice(7));
    if (!skill || claim.object !== "skill:" + skill.digest) throw Error("Skill revision does not match the catalog");
  }
  for (const id of ids("system"))
    if (!VEHICLE_SYSTEM_KNOWLEDGE.some((s) => s.id === id)) throw Error("Unknown system: " + id);
  for (const [kind, model] of [
    ["component", tx.partComponentType],
    ["product", tx.performancePart],
    ["model", tx.model],
    ["variant", tx.modelVariant],
  ] as const) {
    const wanted = ids(kind);
    if (
      wanted.length &&
      (await (model as typeof tx.model).count({ where: { id: { in: wanted } } })) !== wanted.length
    )
      throw Error("Unknown " + kind + " identifier");
  }
}

export async function stageAssertions(sourceId: string, input: unknown[], author: string, ai = false) {
  if (!input.length || input.length > 250) throw Error("Submit 1–250 assertions");
  const rows = input.map(normalized);
  return prisma.$transaction(async (tx) => {
    const source = await tx.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: sourceId } });
    assertGrants(source, "STORE", "INTERNAL_KNOWLEDGE_REVIEW", ...(ai ? ["AI_EXTRACTION"] : []));
    for (const row of rows) assertGrants(source, ...row.uses);
    await validateReferences(tx, rows);
    return tx.mechanicAssertion.createMany({
      data: rows.map((row) => ({ ...row, sourceId, author, digest: digest(row) })),
      skipDuplicates: true,
    });
  });
}

function assertReviewRights(
  source: { sourceType: string; active: boolean; approvedUses: string[] },
  uses: string[],
) {
  if (source.sourceType === "EDUCATIONAL_CHAPTER" && uses.length === 1 && uses[0] === "INTERNAL_KNOWLEDGE_REVIEW")
    return assertGrants(source, "INTERNAL_KNOWLEDGE_REVIEW");
  assertGrants(source, "STORE", "INTERNAL_KNOWLEDGE_REVIEW", ...uses);
}
export async function reviewBatch(
  ids: string[],
  action: "APPROVE" | "REJECT" | "PUBLISH",
  actor: string,
  note: string,
) {
  const unique = [...new Set(ids)].sort();
  if (!unique.length || unique.length > 250 || !note.trim() || note.length > 640)
    throw Error("Choose up to 250 rows and give a review reason");
  if (
    !process.env.KNOWLEDGE_REVIEWER_IDS?.split(",")
      .map((s) => s.trim())
      .includes(actor)
  )
    throw Error("Designated human reviewer required");
  return prisma.$transaction(
    async (tx) => {
      // Serializes cross-source conflict checks and prevents concurrent opposing publications.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
      const rows = await tx.mechanicAssertion.findMany({
        where: { id: { in: unique } },
        include: { source: true },
      });
      if (rows.length !== unique.length) throw Error("A selected assertion is missing");
      for (const row of rows) {
        if (row.author === actor || row.status !== (action === "PUBLISH" ? "APPROVED" : "PENDING"))
          throw Error("Independent review and the expected state are required");
        if (action !== "REJECT") assertReviewRights(row.source, row.uses);
      }
      const parents = rows.some((row) => row.replaces)
        ? await tx.$queryRaw<{ child: string; id: string }[]>`
      WITH RECURSIVE versions(child,id) AS (
        SELECT id,replaces FROM "MechanicAssertion" WHERE id IN (${Prisma.join(unique)}) AND replaces IS NOT NULL
        UNION SELECT v.child,p.replaces FROM versions v JOIN "MechanicAssertion" p ON p.id=v.id WHERE p.replaces IS NOT NULL
      ) SELECT child,id FROM versions`
        : [];
      if (action !== "REJECT") {
        const opposing = await tx.$queryRaw<{ child: string; id: string }[]>`
        SELECT a.id AS child,n.id FROM "MechanicAssertion" a JOIN "MechanicKnowledgeSource" s ON s.id=a."sourceId"
        JOIN "MechanicAssertion" n ON n.subject=a.subject AND n.predicate=a.predicate AND n.object=a.object AND n.affirmed<>a.affirmed
        JOIN "MechanicKnowledgeSource" ns ON ns.id=n."sourceId"
        WHERE a.id IN (${Prisma.join(unique)}) AND n.status IN ('PENDING','APPROVED','PUBLISHED') AND ns.active
        AND (ns."organizationId" IS NULL OR ns."organizationId"=s."organizationId")
        AND (a.scope='general' OR n.scope='general' OR a.scope=n.scope OR split_part(a.scope,':',1)<>split_part(n.scope,':',1))`;
        const predecessors = new Set(parents.map((p) => p.child + "/" + p.id));
        if (opposing.some((p) => !predecessors.has(p.child + "/" + p.id)))
          throw Error("Resolve opposing evidence before approval or publication");
      }
      if (action === "PUBLISH" && parents.length)
        await tx.mechanicAssertion.updateMany({
          where: { id: { in: parents.map((p) => p.id) }, status: "PUBLISHED" },
          data: { status: "SUPERSEDED" },
        });
      await tx.mechanicAssertion.updateMany({
        where: { id: { in: unique } },
        data:
          action === "PUBLISH"
            ? { status: "PUBLISHED", publishedAt: new Date() }
            : {
                status: action === "APPROVE" ? "APPROVED" : "REJECTED",
                reviewer: actor,
                reviewedAt: new Date(),
                reviewNote: note.trim(),
              },
      });
      return rows.length;
    },
    { timeout: 30000 },
  );
}

export async function reviseAssertion(id: string, raw: unknown, author: string) {
  const row = normalized(raw);
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const previous = await tx.mechanicAssertion.findUniqueOrThrow({ where: { id }, include: { source: true } });
    if (!["PUBLISHED", "PENDING", "REJECTED"].includes(previous.status))
      throw Error("This revision cannot be corrected");
    assertReviewRights(previous.source, row.uses);
    await validateReferences(tx, [row]);
    if (previous.status === "PENDING")
      await tx.mechanicAssertion.update({ where: { id }, data: { status: "SUPERSEDED" } });
    return tx.mechanicAssertion.create({
      data: {
        ...row,
        sourceId: previous.sourceId,
        author,
        replaces: id,
        revision: previous.revision + 1,
        digest: digest(row),
      },
    });
  });
}

export async function recordKnowledgeReport(sourceId: string, raw: unknown, actor: string, tenant: string | null) {
  const row = reportContract.parse(raw);
  const source = await prisma.mechanicKnowledgeSource.findUniqueOrThrow({ where: { id: sourceId } });
  assertGrants(source, "STORE", "RECORD_OUTCOMES");
  if (source.organizationId !== tenant) throw Error("Report scope mismatch");
  const report = await prisma.mechanicKnowledgeReport.upsert({
    where: { sourceId_externalKey: { sourceId, externalKey: row.externalKey } },
    create: { ...row, sourceId, recordedBy: actor },
    update: {},
  });
  if (report.subject !== row.subject || report.object !== row.object || report.kind !== row.kind)
    throw Error("Outcome key reused for different content");
  return report;
}

export async function verifyReport(id: string, actor: string) {
  if (
    !process.env.KNOWLEDGE_REVIEWER_IDS?.split(",")
      .map((s) => s.trim())
      .includes(actor)
  )
    throw Error("Designated human reviewer required");
  const result = await prisma.mechanicKnowledgeReport.updateMany({
    where: {
      id,
      state: "REPORTED",
      recordedBy: { not: actor },
      source: { active: true, approvedUses: { hasEvery: ["STORE", "RECORD_OUTCOMES"] } },
    },
    data: { state: "VERIFIED", reviewedAt: new Date(), reviewedBy: actor },
  });
  if (result.count !== 1) throw Error("Eligible report and independent reviewer required");
}

export async function stageVerifiedReport(reportId: string, raw: unknown, actor: string) {
  const report = await prisma.mechanicKnowledgeReport.findUniqueOrThrow({
    where: { id: reportId },
    include: { source: true },
  });
  if (report.state !== "VERIFIED") throw Error("A verified outcome is required");
  if (report.kind === "ENTERPRISE_INQUIRY") throw Error("Commercial workflow signals cannot establish a technical assertion");
  // Learning never changes the source's tenant or grants. The report ID is for internal audit.
  assertGrants(report.source, "STORE", "SHARED_LEARNING", "INTERNAL_KNOWLEDGE_REVIEW");
  const row = normalized(raw);
  if (row.subject !== report.subject || row.object !== report.object)
    throw Error("The proposal must describe this verified observation");
  if (!row.uses.every((use) => use === "INTERNAL_KNOWLEDGE_REVIEW"))
    throw Error("Outcome proposals start in internal review");
  return stageAssertions(report.sourceId, [{ ...row, locator: "Verified outcome " + report.id }], actor);
}

export async function revokeGraphSource(sourceId: string) {
  const result = await prisma.mechanicKnowledgeSource.updateMany({
    where: { id: sourceId, active: true, sourceType: "GRAPH_SOURCE" },
    data: { active: false },
  });
  if (result.count !== 1) throw Error("Select an active graph source revision");
}
