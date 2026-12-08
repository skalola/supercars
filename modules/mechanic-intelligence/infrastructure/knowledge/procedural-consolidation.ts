import { units as physicalDimensions } from "../../domain/engineering-units";
import { matchedLoadedPath, voltageBalance } from "../../domain/loaded-path-experience";
import { applyStoredPathProgram, pathSkill, pathPolicy } from "./loaded-path-skill";
import { directUnitConversion } from "../../domain/engineering-perception";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { calculateEngineering } from "../../domain/engineering-tools";
import type { KnowledgePassage } from "../../domain/cognitive-contract";
import { applyCognitiveSelection } from "../../domain/cognitive-investigation";
import { digest, normalized } from "./contracts";

const policy = "policy:objective-conversion-v2";
// A scale conversion changes the unit, not the evidence supplied by the caller.
function conversionRequirement(from: string, to: string) {
  const dimension = physicalDimensions[from];
  if (!dimension || dimension !== physicalDimensions[to]) return null;
  return {version:1, dimension, from, to, cardinality:1, representation:"SCALAR", preservesEvidenceRole:true};
}
const receipt = z.object({
  decision: z.literal("REASONED"),
  reasoningTrace: z.object({
    executionClass: z.literal("EVALUATION"),
    contradiction: z.literal(false),
    retrieved: z.array(z.object({ id: z.string(), revision: z.string() })),
    quantities: z.tuple([z.object({ id: z.string(), value: z.number(), unit: z.string() })]),
    calculations: z.tuple([
      z.object({
        op: z.literal("convert"),
        args: z.tuple([z.string()]),
        value: z.number(),
        unit: z.string(),
      }),
    ]),
  }),
});

const definition = z.object({
  sourceBacked: z.literal(true),
  computationallyVerified: z.literal(true),
  scale: z.object({
    from: z.string(),
    to: z.string(),
    factor: z.number().positive(),
    offset: z.number().finite().default(0),
  }),
});
const skillSubject = (from: string, to: string) => "check:unit-conversion-" + digest([from, to]).slice(0, 24);

export async function consolidateObjectiveRuns(
  organizationId: string,
  runIds: string[],
  evidenceId: string,
  phase: "PROPOSE" | "PUBLISH" | "ROLLBACK" = "PROPOSE",
  replaces?: string,
) {
  if (runIds.length < 2 || runIds.length > 32 || new Set(runIds).size !== runIds.length)
    throw Error("Choose distinct authorized lab runs");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const edge = await tx.mechanicAssertion.findFirstOrThrow({
      where: {
        id: evidenceId,
        status: "PUBLISHED",
        author: "policy:engineering-units-v1",
        predicate: "PRODUCES",
        affirmed: true,
        source: {
          active: true,
          organizationId: null,
          code: { not: "synthetic-bench-metrology" },
        },
      },
      include: { source: true },
    });
    const allowed = ["CONSUMER_DISPLAY", "B2B_API", "PROVIDER_CONTEXT"];
    if (!allowed.every((use) => edge.uses.includes(use) && edge.source.approvedUses.includes(use)))
      throw Error("Insufficient knowledge rights");
    const runs = await tx.enterpriseRecoveryAgentRun.findMany({
      where: {
        id: { in: runIds },
        organizationId,
        siteAdminRun: true,
        status: "COMPLETED",
        providerRequests: { gt: 0 },
        input: { path: ["purpose"], equals: "OBJECTIVE_PUBLIC_UNIT_LAB" },
      },
      select: { id: true, result: true },
    });
    if (runs.length !== runIds.length)
      throw Error("Consolidation accepts explicitly opted-in public unit exercises only");
    const { scale } = definition.parse(JSON.parse(edge.reviewNote ?? "null"));
    const first = receipt.parse(runs[0].result).reasoningTrace;
    const from = first.quantities[0].unit,
      to = first.calculations[0].unit;
    const factor =
      from === scale.from && to === scale.to
        ? scale.factor
        : from === scale.to && to === scale.from
          ? 1 / scale.factor
          : null;
    if (!factor) throw Error("Published evidence does not bind those units");
    const offset = from === scale.from ? scale.offset : -scale.offset / scale.factor;
    const expected = (value: number) => Number((value * factor + offset).toPrecision(9));
    const inputs = new Set<number>();
    const experience: { event: string; input: number; output: number }[] = [];
    for (const run of runs) {
      const trace = receipt.parse(run.result).reasoningTrace;
      const [q] = trace.quantities,
        [result] = trace.calculations;
      if (
        !trace.retrieved.some((p) => p.id === edge.id && p.revision === edge.source.revision) ||
        q.unit !== from ||
        result.unit !== to ||
        result.args[0] !== q.id ||
        result.value !== expected(q.value)
      )
        throw Error("Observed operation does not reproduce the published definition");
      inputs.add(q.value);
      experience.push({
        event: digest(run.id),
        input: q.value,
        output: result.value,
      });
    }
    if (inputs.size < 2) throw Error("Two distinct operand values are required");
    // Re-execute the proposed plan on unobserved magnitudes; a successful training trace alone cannot publish it.
    const holdouts = [0.03125, 7.8125, 411.375].filter((value) => !inputs.has(value));
    if (!holdouts.length) throw Error("No independent regression operand");
    for (const value of holdouts) {
      const result = calculateEngineering("convert", [{ value, unit: from }], to);
      if (!result.ok || result.value !== expected(value)) throw Error("Regression failure");
    }
    const row = normalized({
      subject: skillSubject(from, to),
      predicate: "EXPLAINED_BY",
      object: edge.subject,
      scope: "general",
      statement: `Convert a single supplied reading from ${from} to ${to}.`,
      conditions: [
        "Standalone conversion only.",
        "Exclude diagnosis, vehicle specifications, repair and mixed references.",
      ],
      locator: edge.locator,
      competencies: [],
      uses: allowed,
    });
    const evidenceRequirement = conversionRequirement(from,to);
    if (!evidenceRequirement) throw Error("Unsupported conversion evidence dimension");
    const proof = JSON.stringify({
      evidenceRequirement,
      version: 1,
      evidenceId,
      revision: edge.source.revision,
      operation: "convert",
      ...(replaces ? { revises: replaces } : {}),
      from,
      to,
      applicableArchitectures: "all",
      trainedOperands: inputs.size,
      experience: experience.sort((a, b) => a.event.localeCompare(b.event)),
      regressionInputs: holdouts,
      regressionCases: holdouts.length,
      repairAuthorization: false,
    });
    const identity = {
      sourceId: edge.sourceId,
      author: policy,
      subject: row.subject,
      object: edge.subject,
    };
    const predecessor = replaces
      ? await tx.mechanicAssertion.findFirstOrThrow({
          where: { ...identity, id: replaces },
        })
      : null;
    if (
      predecessor &&
      JSON.stringify(JSON.parse(predecessor.reviewNote ?? "{}").experience) ===
        JSON.stringify(JSON.parse(proof).experience)
    )
      throw Error("Revision needs new experience evidence");
    const hash = predecessor
      ? digest([row, policy, evidenceId, predecessor.id, proof])
      : digest([row, policy, evidenceId]);
    const where = {
      sourceId_digest: { sourceId: edge.sourceId, digest: hash },
    };
    const original = await tx.mechanicAssertion.findUnique({ where });
    if (phase !== "PROPOSE" && !original) throw Error("Propose the verified candidate before publication");
    const latest =
      predecessor && !original
        ? await tx.mechanicAssertion.aggregate({
            where: identity,
            _max: { revision: true },
          })
        : undefined;
    const candidate =
      original ??
      (await tx.mechanicAssertion.create({
        data: {
          ...row,
          digest: hash,
          sourceId: edge.sourceId,
          author: policy,
          status: "PENDING",
          reviewNote: proof,
          revision: (latest?._max.revision ?? 0) + 1,
        },
      }));
    if (phase === "ROLLBACK") {
      if (candidate.status !== "SUPERSEDED" || candidate.reviewNote !== proof)
        throw Error("Rollback requires the previously validated evidence");
      const replacement = await tx.mechanicAssertion.findFirstOrThrow({
        where: {
          ...identity,
          reviewNote: { contains: '"revises":' + JSON.stringify(candidate.id) },
          status: { in: ["PUBLISHED", "REJECTED"] },
        },
        orderBy: { revision: "desc" },
      });
      const active = await tx.mechanicAssertion.findFirst({
        where: { ...identity, status: "PUBLISHED" },
      });
      if (active && active.id !== replacement.id) throw Error("Newer revision is active");
      if (replacement.status === "PUBLISHED")
        await tx.mechanicAssertion.update({
          where: { id: replacement.id },
          data: { status: "SUPERSEDED" },
        });
    } else {
      if (!["PENDING", "PUBLISHED"].includes(candidate.status))
        throw Error("Skill revision is withdrawn or superseded");
      if (phase === "PROPOSE" || candidate.status === "PUBLISHED") return candidate;
      if (candidate.reviewNote !== proof)
        throw Error("Publication must reproduce the proposed skill evidence");
      if (predecessor) {
        if (predecessor.status !== "PUBLISHED") throw Error("Previous revision is no longer current");
        await tx.mechanicAssertion.update({
          where: { id: predecessor.id },
          data: { status: "SUPERSEDED" },
        });
      }
    }
    return tx.mechanicAssertion.update({
      where: { id: candidate.id },
      data: {
        status: "PUBLISHED",
        publishedAt: new Date(),
        reviewedAt: new Date(),
      },
    });
  });
}

export async function withdrawObjectiveSkill(id: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('mechanic-knowledge-publication'))`;
    const skill = await tx.mechanicAssertion.findFirstOrThrow({
      where: {
        id,
        author: policy,
        status: { in: ["PENDING", "PUBLISHED", "REJECTED"] },
      },
    });
    return skill.status === "REJECTED"
      ? skill
      : tx.mechanicAssertion.update({
          where: { id },
          data: { status: "REJECTED" },
        });
  });
}

type ObjectiveReuseDecision = "APPLICABILITY_MISMATCH" | "EVIDENCE_INSUFFICIENCY" |
  "NO_ELIGIBLE_BINDING" | "VERIFICATION_REJECTION" | "RETRIEVAL_FAILURE" | "VERIFIED_REUSE";

export async function reuseObjectiveSkill(
  turns: readonly string[],
  passages: readonly KnowledgePassage[],
  audience: "OWNER" | "SHOP",
  onLookup?: () => void,
  tenant?: string,
  onDecision?: (decision: ObjectiveReuseDecision) => void,
) {
  const units = directUnitConversion(turns);
  const candidates = passages.flatMap((p) => p.assertionIds ?? []);
  const skip = (decision: ObjectiveReuseDecision) => {
    onDecision?.(decision);
    return null;
  };
  const path = units ? undefined : matchedLoadedPath(turns);
  if (!units && !path) return skip("APPLICABILITY_MISMATCH");
  if (!candidates.length || (path && !passages.some((p) => p.relation?.subject === voltageBalance)))
    return skip("EVIDENCE_INSUFFICIENCY");
  const subject = units ? skillSubject(units.from, units.to) : pathSkill;
  const required = units && conversionRequirement(units.from, units.to);
  if (units && !required) return skip("APPLICABILITY_MISMATCH");
  const evidence = units
    ? Prisma.sql`e.author='policy:engineering-units-v1' AND src.code<>'synthetic-bench-metrology'
    AND (NOT (s."reviewNote"::jsonb ? 'evidenceRequirement') OR s."reviewNote"::jsonb -> 'evidenceRequirement' = ${JSON.stringify(required)}::jsonb)
    AND s."reviewNote"::jsonb ->> 'evidenceId' = e.id AND s."reviewNote"::jsonb ->> 'revision' = src.revision`
    : Prisma.sql`e.author='policy:workshop-relationships-v1' AND e.subject=${voltageBalance} AND e.predicate='DEPENDS_ON'
      AND e.object='principle:common-series-path' AND src.code='scd-workshop-relationships' AND src.revision='1'
      AND s."reviewNote"::jsonb ->> 'evidenceId' = e.id AND s."reviewNote"::jsonb ->> 'edition' = src.revision`;
  const channel = audience === "OWNER" ? "CONSUMER_DISPLAY" : "B2B_API";
  onLookup?.();
  const [binding] = await prisma.$queryRaw<
    {
      id: string;
      revision: number;
      evidence: string;
      edition: string;
      program: unknown;
    }[]
  >`
    SELECT s.id,s.revision,e.id AS evidence,src.revision AS edition,
      ${units ? Prisma.sql`NULL::jsonb` : Prisma.sql`s."reviewNote"::jsonb -> 'program'`} AS program FROM "MechanicAssertion" s JOIN "MechanicAssertion" e ON e."sourceId"=s."sourceId" AND e.subject=s.object
    JOIN "MechanicKnowledgeSource" src ON src.id=e."sourceId"
    WHERE e.id IN (${Prisma.join(candidates)}) AND s.subject=${subject} AND s.author=${units ? policy : pathPolicy} AND s.status='PUBLISHED' AND s.reviewer IS NULL AND s."reviewedAt" IS NOT NULL AND s.affirmed AND s.scope='general'
    AND s.predicate='EXPLAINED_BY' AND e.status='PUBLISHED' AND e.affirmed AND ${evidence}
    AND src.active AND src."organizationId" IS NULL
    AND 'PROVIDER_CONTEXT'=ANY(s.uses) AND 'PROVIDER_CONTEXT'=ANY(e.uses) AND 'PROVIDER_CONTEXT'=ANY(src."approvedUses")
    AND ${channel}=ANY(s.uses) AND ${channel}=ANY(e.uses) AND ${channel}=ANY(src."approvedUses")
    AND NOT EXISTS (SELECT 1 FROM "MechanicAssertion" n JOIN "MechanicKnowledgeSource" ns ON n."sourceId"=ns.id
      WHERE ns.active AND (ns."organizationId" IS NULL OR ns."organizationId"=${audience === "SHOP" ? (tenant ?? null) : null}) AND n.status='PUBLISHED' AND NOT n.affirmed AND n.subject IN (e.subject,s.subject)
        AND ((n.predicate=e.predicate AND n.object=e.object) OR (n.predicate=s.predicate AND n.object=s.object))) LIMIT 1`.catch((error: unknown) => {
      onDecision?.("RETRIEVAL_FAILURE");
      throw error;
    });
  if (!binding) return skip("NO_ELIGIBLE_BINDING");
  const idx = passages.findIndex(
    (p) => p.assertionIds?.includes(binding.evidence) && p.sourceRevision === binding.edition,
  );
  if (idx < 0) return skip("VERIFICATION_REJECTION");
  const calculation = units
    ? "convert q0 " + units.to
    : path && applyStoredPathProgram(binding.program, path);
  if (!calculation) return skip("VERIFICATION_REJECTION");
  const plan = applyCognitiveSelection(
    turns,
    {
      calculation,
      method: "none",
      passage: "e" + idx,
      facts: [],
      contradiction: "none",
    },
    passages,
    audience,
  );
  if (!plan) return skip("VERIFICATION_REJECTION");
  onDecision?.("VERIFIED_REUSE");
  return { plan, skillId: binding.id, skillRevision: binding.revision };
}
